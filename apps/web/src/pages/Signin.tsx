import { signinSchema } from "@mindmark/shared";
import { useState } from "react";
import { errorMessage, fieldErrors } from "../api/errors";
import { useSignin } from "../auth/useAuth";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { validate } from "../lib/validate";
import { AuthLayout } from "./AuthLayout";

export function Signin() {
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const signin = useSignin();

  function submit() {
    const result = validate(signinSchema, values);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    // On success the page's guard moves on (see RedirectIfSignedIn).
    signin.mutate(result.data, { onError: (error) => setErrors(fieldErrors(error)) });
  }

  const set = (field: keyof typeof values) => (value: string) =>
    setValues((v) => ({ ...v, [field]: value }));

  return (
    <AuthLayout
      title="Sign in"
      onSubmit={submit}
      formError={signin.isError && !Object.keys(errors).length ? errorMessage(signin.error) : undefined}
      footer={{ text: "No account yet?", linkText: "Sign up", to: "/signup" }}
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
        label="Password"
        type="password"
        name="password"
        autoComplete="current-password"
        value={values.password}
        onChange={set("password")}
        error={errors.password}
      />
      <div className="m-2">
        <Button
          type="submit"
          variant="primary"
          text={signin.isPending ? "Signing in…" : "Sign in"}
          fullWidth
          loading={signin.isPending}
        />
      </div>
    </AuthLayout>
  );
}
