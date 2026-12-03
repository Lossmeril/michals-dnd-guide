import { getDict } from "@/lib/i18n/server";
import AuthShell, { GuardStory } from "../authShell";
import { SignupForm } from "./signup-form";
import { pageMetadata } from "@/lib/metadata";

export const generateMetadata = async () =>
  pageMetadata({ title: (await getDict()).account.signup.title });

const SignUpPage = async () => {
  const t = (await getDict()).account.signup;
  return (
  <AuthShell
    title={t.title}
    switchText={t.switchText}
    switchLabel={t.switchLabel}
    switchHref="/login"
    story={<GuardStory lines={t.story} />}
  >
    <SignupForm />
  </AuthShell>
  );
};

export default SignUpPage;
