"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";

import { LANDING_COPY } from "@/lib/landing-copy";
import { validateUsernameInput } from "@/lib/username";

/**
 * Landing username form. A native <form>, so Enter and the button both submit.
 * The value is trimmed and validated; a valid name navigates to /g/{username}.
 */
export default function UsernameForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateUsernameInput(value);
    if (!result.ok) {
      setError(result.message);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setPending(true);
    router.push(`/g/${encodeURIComponent(result.username)}`);
  }

  const hasError = error !== null;

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <label htmlFor={inputId} className="sr-only">
        {LANDING_COPY.usernameLabel}
      </label>
      <div className="landing-search">
        <span aria-hidden="true" className="landing-search-prefix">
          github.com/
        </span>
        <input
          ref={inputRef}
          id={inputId}
          name="username"
          type="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          placeholder={LANDING_COPY.usernamePlaceholder}
          className="landing-search-input"
        />
        <button type="submit" className="ui-btn ui-btn-primary ui-btn-lg" disabled={pending}>
          {pending ? "Opening…" : LANDING_COPY.submit}
        </button>
      </div>
      {hasError ? (
        <p id={errorId} role="alert" className="mt-2 text-left font-ui text-sm text-crimson-200">
          {error}
        </p>
      ) : null}
    </form>
  );
}
