import { ZodError } from "zod";

export type ActionError = {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string[]>;
};

export type ActionResult<T extends object = object> = ({ ok: true; message?: string } & T) | ActionError;

export class DomainError extends Error {
  readonly code: string;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(message: string, options?: { code?: string; fieldErrors?: Record<string, string[]> }) {
    super(message);
    this.name = "DomainError";
    this.code = options?.code ?? "DOMAIN_ERROR";
    this.fieldErrors = options?.fieldErrors;
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}

export function actionError(error: unknown, fallback = "Something went wrong. Please try again."): ActionError {
  if (isDomainError(error)) {
    return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
  }
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return {
      ok: false,
      error: "Please correct the highlighted fields.",
      fieldErrors,
    };
  }
  if (process.env.NODE_ENV === "development") {
    console.error(error);
  } else {
    console.error("[action]", error instanceof Error ? error.message : "Unknown error");
  }
  return { ok: false, error: fallback };
}
