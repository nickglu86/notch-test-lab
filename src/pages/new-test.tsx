import { type FormEvent, type ReactNode, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { ApiError, createTestCase } from "@/lib/api";
import { usePolicy } from "@/hooks/use-policy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Sentiment = "positive" | "neutral" | "negative";

type FormState = {
  name: string;
  category: string;
  prompt: string;
  expectedSentiment: Sentiment;
  expectedKeywords: string; // CSV in the input, parsed to array on submit
};

const INITIAL_FORM: FormState = {
  name: "",
  category: "",
  prompt: "",
  expectedSentiment: "neutral",
  expectedKeywords: "",
};

const SENTIMENTS: Sentiment[] = ["positive", "neutral", "negative"];

export function NewTestPage() {
  const { policyId } = useParams<{ policyId: string }>();
  const navigate = useNavigate();
  const {
    policy,
    loading: policyLoading,
    error: policyError,
  } = usePolicy(policyId);

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof FormState, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function validate(): boolean {
    const errors: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) errors.name = "Name is required";
    if (!form.category) errors.category = "Category is required";
    if (!form.prompt.trim()) errors.prompt = "Prompt is required";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!policyId) return;
    if (!validate()) return;

    setSubmitting(true);
    setSubmitError(null);

    const payload = {
      name: form.name.trim(),
      category: form.category,
      prompt: form.prompt.trim(),
      expectedSentiment: form.expectedSentiment,
      expectedKeywords: form.expectedKeywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
    };

    try {
      await createTestCase(policyId, payload);
      navigate(`/policies/${policyId}/tests`);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Failed to create test case";
      setSubmitError(message);
      setSubmitting(false);
    }
  }

  if (policyLoading) {
    return (
      <div className="text-muted-foreground py-12 text-center" role="status">
        Loading policy...
      </div>
    );
  }

  if (policyError || !policy) {
    return (
      <div className="py-12 text-center">
        <p className="text-destructive mb-4" role="alert">
          {policyError ?? "Policy not found"}
        </p>
        <Link to="/policies">
          <Button variant="outline">Back to policies</Button>
        </Link>
      </div>
    );
  }

  if (policy.status === "draft") {
    return (
      <div className="py-12 text-center">
        <h1 className="text-2xl font-bold mb-2">{policy.name}</h1>
        <p className="text-muted-foreground mb-4">
          This policy is in draft. You can't add test cases yet.
        </p>
        <Link to="/policies">
          <Button variant="outline">Back to policies</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <Link
        to={`/policies/${policyId}/tests`}
        className="text-sm text-muted-foreground hover:underline"
      >
        Back to tests
      </Link>
      <h1 className="text-2xl font-bold mt-1 mb-6">
        New test case for {policy.name}
      </h1>

      {submitError && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <Field label="Name" id="name" error={fieldErrors.name} required>
          <Input
            id="name"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="e.g. Refund eligibility check"
            disabled={submitting}
            required
          />
        </Field>

        <Field
          label="Category"
          id="category"
          error={fieldErrors.category}
          required
        >
          <select
            id="category"
            value={form.category}
            onChange={(e) => setField("category", e.target.value)}
            disabled={submitting}
            required
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="" disabled>
              Select a category
            </option>
            {policy.categories.map((c) => (
              <option key={c.id} value={c.label}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Prompt template"
          id="prompt"
          error={fieldErrors.prompt}
          hint="Use {{variable}} placeholders, e.g. {{customer_name}} or {{account_id}}."
          required
        >
          <textarea
            id="prompt"
            value={form.prompt}
            onChange={(e) => setField("prompt", e.target.value)}
            disabled={submitting}
            rows={5}
            placeholder="Hi, I'd like a refund for order {{order_id}}..."
            required
            className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </Field>

        <fieldset className="space-y-2" disabled={submitting}>
          <legend className="text-sm font-medium mb-2">
            Expected sentiment
          </legend>
          <div className="flex gap-4">
            {SENTIMENTS.map((s) => (
              <label
                key={s}
                className="inline-flex items-center gap-2 text-sm capitalize"
              >
                <input
                  type="radio"
                  name="expectedSentiment"
                  value={s}
                  checked={form.expectedSentiment === s}
                  onChange={() => setField("expectedSentiment", s)}
                />
                {s}
              </label>
            ))}
          </div>
        </fieldset>

        <Field
          label="Expected keywords"
          id="keywords"
          hint="Optional. Comma-separated words the agent's response should contain."
        >
          <Input
            id="keywords"
            value={form.expectedKeywords}
            onChange={(e) => setField("expectedKeywords", e.target.value)}
            placeholder="refund, process"
            disabled={submitting}
          />
        </Field>

        <div className="flex items-center gap-2 pt-2">
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creating…
              </>
            ) : (
              "Create test case"
            )}
          </Button>
          <Link to={`/policies/${policyId}/tests`}>
            <Button type="button" variant="outline" disabled={submitting}>
              Cancel
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  id,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-1.5">
        {label}
        {required && (
          <span className="text-destructive ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      )}
      {error && (
        <p className="mt-1 text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
