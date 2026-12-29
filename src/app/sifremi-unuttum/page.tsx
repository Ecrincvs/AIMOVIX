import type { Metadata } from "next";
import { ForgotForm } from "@/components/AccountForms";
import { getMessages } from "@/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).auth.forgotTitle });
export default function Page() { return <div className="wrap page auth"><ForgotForm /></div>; }
