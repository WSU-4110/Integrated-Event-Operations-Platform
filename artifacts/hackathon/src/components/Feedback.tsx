import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";

type Form = {
  state: "open" | "closed" | "submitted";
  questions: { key: string; label: string }[];
  notice: string;
};

const periodPath = "/api/admin/feedback/period";
const fieldClass =
  "block w-full rounded border border-[#353b45] bg-[#111418] p-2 text-[#f7f4ed]";

async function request(path: string, method = "GET", body?: unknown) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  const error = data.error ?? "Something went wrong. Try again.";
  throw Object.assign(new Error(error), {
    status: response.status,
    missing: data.missing,
  });
}

// FR-15: the attendee's form at /feedback.
export function FeedbackPage() {
  const form = useQuery<Form, Error & { status?: number }>({
    queryKey: ["/api/feedback"],
    queryFn: () => request("/api/feedback"),
    retry: false,
  });
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState<string[]>([]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const ratings = Object.fromEntries(
      form.data!.questions.map(({ key }) => [key, Number(data.get(key))]),
    );
    const body = {
      ratings,
      wentWell: data.get("wentWell"),
      improve: data.get("improve"),
    };
    setSending(true);
    setError("");
    setMissing([]);
    try {
      await request("/api/feedback", "POST", body);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
      setMissing((e as { missing?: string[] }).missing ?? []);
    } finally {
      setSending(false);
    }
  }

  const done = sent || form.data?.state === "submitted";
  return (
    <main className="mx-auto min-h-screen max-w-xl p-5 py-10 text-[#f7f4ed]">
      <h1 className="display mb-6 text-3xl">Event feedback</h1>
      {form.isLoading && <p>Loading…</p>}
      {form.error && <p role="alert">{form.error.message}</p>}
      {form.error?.status === 401 && (
        <a
          className="btn btn-primary mt-4"
          href="/api/login?returnTo=%2Ffeedback"
        >
          Sign in with Google
        </a>
      )}
      {done && <p role="status">Thanks, your feedback was saved.</p>}
      {!done && form.data?.state === "closed" && <p>Feedback is closed.</p>}
      {!done && form.data?.state === "open" && (
        <form onSubmit={submit} className="grid gap-5">
          <p className="text-sm text-[#9ca3af]">{form.data.notice}</p>
          {form.data.questions.map(({ key, label }) => (
            <fieldset key={key}>
              <legend className="mb-2">{label} (1 is poor, 5 is great)</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="mr-5">
                  <input
                    type="radio"
                    name={key}
                    value={n}
                    onChange={() =>
                      setMissing((keys) => keys.filter((k) => k !== key))
                    }
                  />{" "}
                  {n}
                </label>
              ))}
              {missing.includes(key) && (
                <p className="text-red-400">Please answer this one.</p>
              )}
            </fieldset>
          ))}
          <label>
            What went well? (optional)
            <textarea name="wentWell" maxLength={2000} className={fieldClass} />
          </label>
          <label>
            What should we improve? (optional)
            <textarea name="improve" maxLength={2000} className={fieldClass} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="btn btn-primary" disabled={sending}>
            {sending ? "Sending…" : "Send feedback"}
          </button>
        </form>
      )}
    </main>
  );
}

// Organizer controls on the admin dashboard.
export function OrganizerFeedback() {
  const period = useQuery<{ open: boolean }>({
    queryKey: [periodPath],
    queryFn: () => request(periodPath),
  });
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const open = period.data?.open;

  async function run(action: Promise<unknown>, success: string) {
    try {
      await action;
      await period.refetch();
      setMessage(success);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  return (
    <section className="panel mt-8 grid gap-3 p-5">
      <h2 className="text-lg font-semibold">Post-event feedback</h2>
      {period.error && <p role="alert">{period.error.message}</p>}
      <button
        className="btn btn-ghost"
        disabled={open === undefined}
        onClick={() =>
          run(request(periodPath, "PUT", { open: !open }), "Saved.")
        }
      >
        {open ? "Close feedback" : "Open feedback"}
      </button>
      <form
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            request("/api/admin/feedback/reopen", "POST", { email }),
            "Response reopened.",
          );
        }}
      >
        <input
          type="email"
          required
          aria-label="Attendee email"
          placeholder="Attendee email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`${fieldClass} flex-1`}
        />
        <button className="btn btn-ghost">Reopen response</button>
      </form>
      <p role="status">{message}</p>
    </section>
  );
}
