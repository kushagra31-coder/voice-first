import { assign, fromPromise, setup } from "xstate";
import type { RequestDTO } from "@app/shared";
import { parseFieldChoice, parsePhone, parseRequest, parseYesNo } from "../parser";
import type {
  AttendantContext,
  AttendantEvent,
  CreateRequestInput,
  SavePhoneInput,
} from "../types";
import {
  appendTranscript,
  applyFailure,
  applyRequestUpdate,
  applySuccessfulTranscript,
  applyTapGroup,
  askPromptKey,
  buildConfirmParams,
  clearField,
  computeNextField,
  errorMessage,
  hasNextFieldAfterTranscript,
  isClosingStatus,
  isRejectedLowConfidence,
  isUnparseableTranscript,
  matchHospital,
  mergeFields,
  nextPrompt,
  toRequestFields,
} from "./helpers";

const createRequestDefault = fromPromise<RequestDTO, CreateRequestInput>(async () => {
  throw new Error("not provided");
});

const savePhoneDefault = fromPromise<RequestDTO, SavePhoneInput>(async () => {
  throw new Error("not provided");
});

function resetFieldsState(): Partial<AttendantContext> {
  return {
    language: "hi",
    fields: {},
    askField: null,
    failures: 0,
    showTapGrid: false,
    transcript: "",
    prompt: null,
    request: null,
    announcedAccepted: 0,
    phoneStep: "none",
    pendingPhone: null,
    error: null,
  };
}

export const attendantMachine = setup({
  types: {
    context: {} as AttendantContext,
    events: {} as AttendantEvent,
    input: {} as { demoMode?: boolean },
  },
  actors: {
    createRequest: createRequestDefault,
    savePhone: savePhoneDefault,
  },
}).createMachine({
  id: "attendant",
  initial: "idle",
  context: ({ input }) => ({
    hospitals: [],
    hospital: null,
    gpsDenied: false,
    location: null,
    demoMode: input?.demoMode ?? true,
    language: "hi",
    fields: {},
    askField: null,
    failures: 0,
    showTapGrid: false,
    transcript: "",
    prompt: null,
    request: null,
    announcedAccepted: 0,
    phoneStep: "none",
    pendingPhone: null,
    error: null,
  }),
  on: {
    HOSPITALS_LOADED: {
      actions: assign({
        hospitals: ({ event }) => event.hospitals,
      }),
    },
    SET_LANGUAGE: {
      // keep the current prompt but say it again in the new language (not on Idle: nothing is being asked there)
      actions: assign(({ context, event, self }) => {
        const inIdle = self.getSnapshot().matches("idle");
        return {
          language: event.language,
          prompt: context.prompt && !inIdle ? nextPrompt(context.prompt, context.prompt.key, context.prompt.params) : context.prompt,
        };
      }),
    },
    RESET: {
      target: ".idle",
      actions: assign(() => resetFieldsState()),
    },
  },
  states: {
    idle: {
      on: {
        HOSPITAL_RESOLVED: {
          actions: assign(({ context, event }) => ({
            hospital: event.hospital,
            gpsDenied: event.gpsDenied,
            location: event.location,
            prompt: event.hospital
              ? nextPrompt(context.prompt, "welcome", { hospital: event.hospital.name })
              : nextPrompt(context.prompt, "askHospital"),
          })),
        },
        TAP_MIC: [
          {
            guard: ({ context }) => context.hospital !== null,
            target: "listening",
          },
          {
            actions: assign(({ context }) => ({
              prompt: nextPrompt(context.prompt, "askHospital"),
            })),
          },
        ],
        TRANSCRIPT: {
          guard: ({ context }) => context.hospital === null,
          actions: assign(({ context, event }) => {
            const matched = matchHospital(context.hospitals, event.text);
            if (matched !== null) {
              return {
                hospital: matched,
                prompt: nextPrompt(context.prompt, "welcome", { hospital: matched.name }),
              };
            }
            return {
              prompt: nextPrompt(context.prompt, "hospitalNotFound"),
            };
          }),
        },
      },
    },
    listening: {
      on: {
        TRANSCRIPT: [
          {
            guard: ({ context, event }) => isRejectedLowConfidence(context, event.text, event.confidence),
            actions: assign(({ context, event }) => applyFailure(context, event.text, "noise")),
          },
          {
            guard: ({ context, event }) => isUnparseableTranscript(context, event.text),
            actions: assign(({ context, event }) => applyFailure(context, event.text, "notUnderstood")),
          },
          {
            guard: ({ context, event }) => hasNextFieldAfterTranscript(context, event.text),
            target: "#attendant.clarifying",
            actions: assign(({ context, event }) => applySuccessfulTranscript(context, event.text)),
          },
          {
            target: "#attendant.confirming.ask",
            actions: assign(({ context, event }) => applySuccessfulTranscript(context, event.text)),
          },
        ],
        NOISE: {
          actions: assign(({ context }) => applyFailure(context)),
        },
        STT_ERROR: [
          {
            guard: ({ event }) => event.error === "not-allowed",
            actions: assign(({ context }) => ({
              showTapGrid: true,
              prompt: nextPrompt(context.prompt, "micDenied"),
            })),
          },
          {
            actions: assign(({ context }) => applyFailure(context)),
          },
        ],
        TAP_GROUP: [
          {
            guard: ({ context, event }) =>
              computeNextField(mergeFields(context.fields, { bloodGroup: event.bloodGroup }), []) !==
              null,
            target: "#attendant.clarifying",
            actions: assign(({ context, event }) => applyTapGroup(context, event.bloodGroup)),
          },
          {
            target: "#attendant.confirming.ask",
            actions: assign(({ context, event }) => applyTapGroup(context, event.bloodGroup)),
          },
        ],
        STOP: {
          target: "#attendant.idle",
        },
      },
    },
    clarifying: {
      on: {
        TRANSCRIPT: [
          {
            guard: ({ context, event }) => isRejectedLowConfidence(context, event.text, event.confidence),
            actions: assign(({ context, event }) => applyFailure(context, event.text, "noise")),
          },
          {
            guard: ({ context, event }) => isUnparseableTranscript(context, event.text),
            actions: assign(({ context, event }) => applyFailure(context, event.text, "notUnderstood")),
          },
          {
            guard: ({ context, event }) => hasNextFieldAfterTranscript(context, event.text),
            actions: assign(({ context, event }) => applySuccessfulTranscript(context, event.text)),
          },
          {
            target: "#attendant.confirming.ask",
            actions: assign(({ context, event }) => applySuccessfulTranscript(context, event.text)),
          },
        ],
        NOISE: {
          actions: assign(({ context }) => applyFailure(context)),
        },
        STT_ERROR: [
          {
            guard: ({ event }) => event.error === "not-allowed",
            actions: assign(({ context }) => ({
              showTapGrid: true,
              prompt: nextPrompt(context.prompt, "micDenied"),
            })),
          },
          {
            actions: assign(({ context }) => applyFailure(context)),
          },
        ],
        TAP_GROUP: [
          {
            guard: ({ context, event }) =>
              computeNextField(mergeFields(context.fields, { bloodGroup: event.bloodGroup }), []) !==
              null,
            actions: assign(({ context, event }) => applyTapGroup(context, event.bloodGroup)),
          },
          {
            target: "#attendant.confirming.ask",
            actions: assign(({ context, event }) => applyTapGroup(context, event.bloodGroup)),
          },
        ],
      },
    },
    confirming: {
      initial: "ask",
      on: {
        // a word of the confirm sentence was changed by hand: merge it and read the sentence back again
        SET_FIELDS: {
          target: ".ask",
          actions: assign(({ context, event }) => {
            const merged = mergeFields(context.fields, event.fields);
            return {
              fields: merged,
              prompt: nextPrompt(context.prompt, "confirm", buildConfirmParams(merged, context.hospital)),
            };
          }),
        },
      },
      states: {
        ask: {
          on: {
            TAP_YES: {
              target: "#attendant.dispatching.sending",
              actions: assign({ error: null }),
            },
            TAP_NO: {
              target: "chooseField",
              actions: assign(({ context }) => ({
                prompt: nextPrompt(context.prompt, "whatToChange"),
              })),
            },
            TRANSCRIPT: [
              {
                guard: ({ event }) => parseYesNo(event.text) === "yes",
                target: "#attendant.dispatching.sending",
                actions: assign(({ context, event }) => ({
                  transcript: appendTranscript(context.transcript, event.text),
                  error: null,
                })),
              },
              {
                guard: ({ event }) => parseYesNo(event.text) === "no",
                target: "chooseField",
                actions: assign(({ context, event }) => ({
                  transcript: appendTranscript(context.transcript, event.text),
                  prompt: nextPrompt(context.prompt, "whatToChange"),
                })),
              },
              {
                guard: ({ event }) => Object.keys(parseRequest(event.text).fields).length > 0,
                actions: assign(({ context, event }) => {
                  const parsed = parseRequest(event.text);
                  const merged = mergeFields(context.fields, parsed.fields);
                  return {
                    transcript: appendTranscript(context.transcript, event.text),
                    fields: merged,
                    prompt: nextPrompt(
                      context.prompt,
                      "confirm",
                      buildConfirmParams(merged, context.hospital),
                    ),
                  };
                }),
              },
              {
                actions: assign(({ context, event }) => ({
                  transcript: appendTranscript(context.transcript, event.text),
                  prompt: nextPrompt(context.prompt, "sayYesNo"),
                })),
              },
            ],
          },
        },
        chooseField: {
          on: {
            TRANSCRIPT: [
              {
                guard: ({ event }) => Object.keys(parseRequest(event.text).fields).length > 0,
                target: "ask",
                actions: assign(({ context, event }) => {
                  const parsed = parseRequest(event.text);
                  const merged = mergeFields(context.fields, parsed.fields);
                  return {
                    transcript: appendTranscript(context.transcript, event.text),
                    fields: merged,
                    prompt: nextPrompt(
                      context.prompt,
                      "confirm",
                      buildConfirmParams(merged, context.hospital),
                    ),
                  };
                }),
              },
              {
                guard: ({ event }) => parseFieldChoice(event.text) !== null,
                target: "#attendant.clarifying",
                actions: assign(({ context, event }) => {
                  const choice = parseFieldChoice(event.text);
                  if (choice === null) return {};
                  return {
                    transcript: appendTranscript(context.transcript, event.text),
                    fields: clearField(context.fields, choice),
                    askField: choice,
                    prompt: nextPrompt(context.prompt, askPromptKey(choice)),
                  };
                }),
              },
              {
                actions: assign(({ context, event }) => ({
                  transcript: appendTranscript(context.transcript, event.text),
                  prompt: nextPrompt(context.prompt, "whatToChange"),
                })),
              },
            ],
            TAP_FIELD: {
              target: "#attendant.clarifying",
              actions: assign(({ context, event }) => ({
                fields: clearField(context.fields, event.field),
                askField: event.field,
                prompt: nextPrompt(context.prompt, askPromptKey(event.field)),
              })),
            },
          },
        },
      },
    },
    dispatching: {
      initial: "sending",
      states: {
        sending: {
          invoke: {
            src: "createRequest",
            input: ({ context }) => ({
              hospitalSlug: context.hospital?.slug ?? "",
              fields: toRequestFields(context.fields),
              transcript: context.transcript,
              language: context.language,
              location: context.location,
              demoMode: context.demoMode,
            }),
            onDone: {
              target: "live",
              actions: assign(({ context, event }) => ({
                request: event.output,
                phoneStep: "asking",
                prompt: nextPrompt(context.prompt, "alerting", {
                  alerted: event.output.funnel.alerted,
                }),
              })),
            },
            onError: {
              target: "#attendant.confirming.ask",
              actions: assign(({ context, event }) => ({
                error: errorMessage(event.error),
                prompt: nextPrompt(context.prompt, "dispatchFailed"),
              })),
            },
          },
        },
        live: {
          initial: "ready",
          on: {
            REQUEST_UPDATED: [
              {
                guard: ({ event }) => isClosingStatus(event.request.status),
                target: "#attendant.closed",
                actions: assign(({ context, event }) => ({
                  request: event.request,
                  prompt: nextPrompt(context.prompt, "closed"),
                })),
              },
              {
                actions: assign(({ context, event }) =>
                  applyRequestUpdate(context, event.request),
                ),
              },
            ],
          },
          states: {
            ready: {
              on: {
                SKIP_PHONE: {
                  actions: assign(({ context }) => ({
                    phoneStep: "skipped",
                    prompt: nextPrompt(context.prompt, "phoneSkipped"),
                  })),
                },
                TAP_PHONE: {
                  target: "savingPhone",
                  actions: assign(({ event }) => ({
                    pendingPhone: event.phone,
                    phoneStep: "saving",
                  })),
                },
                TRANSCRIPT: [
                  {
                    guard: ({ context, event }) =>
                      context.phoneStep === "asking" && parsePhone(event.text) !== null,
                    actions: assign(({ context, event }) => {
                      const phone = parsePhone(event.text);
                      if (phone === null) return {};
                      return {
                        pendingPhone: phone,
                        phoneStep: "confirming",
                        prompt: nextPrompt(context.prompt, "confirmPhone", { phone }),
                      };
                    }),
                  },
                  {
                    guard: ({ context, event }) =>
                      context.phoneStep === "asking" && parseYesNo(event.text) === "no",
                    actions: assign(({ context }) => ({
                      phoneStep: "skipped",
                      prompt: nextPrompt(context.prompt, "phoneSkipped"),
                    })),
                  },
                  {
                    guard: ({ context }) => context.phoneStep === "asking",
                    actions: assign(({ context }) => ({
                      prompt: nextPrompt(context.prompt, "askPhone"),
                    })),
                  },
                  {
                    guard: ({ context, event }) =>
                      context.phoneStep === "confirming" && parseYesNo(event.text) === "yes",
                    target: "savingPhone",
                    actions: assign({
                      phoneStep: "saving",
                    }),
                  },
                  {
                    guard: ({ context, event }) =>
                      context.phoneStep === "confirming" && parseYesNo(event.text) === "no",
                    actions: assign(({ context }) => ({
                      phoneStep: "asking",
                      prompt: nextPrompt(context.prompt, "askPhone"),
                    })),
                  },
                ],
              },
            },
            savingPhone: {
              invoke: {
                src: "savePhone",
                input: ({ context }) => ({
                  requestId: context.request?.id ?? "",
                  phone: context.pendingPhone ?? "",
                }),
                onDone: {
                  target: "ready",
                  actions: assign(({ context, event }) => ({
                    request: event.output,
                    phoneStep: "done",
                    prompt: nextPrompt(context.prompt, "phoneSaved"),
                  })),
                },
                onError: {
                  target: "ready",
                  actions: assign(({ context }) => ({
                    phoneStep: "asking",
                    prompt: nextPrompt(context.prompt, "askPhone"),
                  })),
                },
              },
            },
          },
        },
      },
    },
    closed: {},
  },
});
