import { signupSchema } from "@mindmark/shared";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { errorMessage, fieldErrors } from "../api/errors";
import { useSignup } from "../auth/useAuth";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { validate } from "../lib/validate";
import { AuthLayout } from "./AuthLayout";

export function Signup() {
  const [values, setValues] = useState({ email: "", displayName: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const signup = useSignup();
  const navigate = useNavigate();

  function submit() {
    // Same rules as the API (shared package), so problems show up at once.
    const result = validate(signupSchema, values);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    signup.mutate(result.data, {
      // Signing up also signs in.
      onSuccess: () => navigate("/dashboard", { replace: true }),
      onError: (error) => setErrors(fieldErrors(error)),
    });
  }

  const set = (field: keyof typeof values) => (value: string) =>
    setValues((v) => ({ ...v, [field]: value }));

  return (
    <AuthLayout
      title="Create your account"
      onSubmit={submit}
      formError={signup.isError && !Object.keys(errors).length ? errorMessage(signup.error) : undefined}
      footer={{ text: "Already have an account?", linkText: "Sign in", to: "/signin" }}
    >
      <Input
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        value={values.email}
        onChange={set("email")}
        error={errors.email}
      />
      <Input
        label="Display name"
        name="displayName"
        autoComplete="nickname"
        value={values.displayName}
        onChange={set("displayName")}
        error={errors.displayName}
      />
      <Input
        label="Password (at least 8 characters)"
        type="password"
        name="password"
        autoComplete="new-password"
        value={values.password}
        onChange={set("password")}
        error={errors.password}
      />
      <div className="m-2">
        <Button
          type="submit"
          variant="primary"
          text={signup.isPending ? "Creating account…" : "Sign up"}
          fullWidth
          loading={signup.isPending}
        />
      </div>
    </AuthLayout>
  );
}
