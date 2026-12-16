import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";

export default async function DeleteAccountPage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen bg-canvas py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-xs">
                SC
              </div>
              <span className="font-bold text-slate-900">SlotCraft AI</span>
            </Link>
            <div className="flex items-center gap-3 text-xs font-medium text-primary">
              <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
              <Link href="/terms" className="hover:underline">Terms</Link>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">Account &amp; Data Deletion</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            In compliance with user privacy and Google Play Data Safety standards, SlotCraft AI lets you permanently delete your account and personal records at any time.
          </p>
          <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
            <li><strong>Customer accounts:</strong> Deletes your user account, personal profile, reminder preferences, and saved customer contact record.</li>
            <li><strong>Staff accounts:</strong> Deletes your staff profile, availability rules, and account credentials.</li>
            <li><strong>Business Owner accounts:</strong> Deletes your account, business profile, services, custom forms, staff profiles, and tenant appointment history.</li>
          </ul>
        </div>

        {user ? (
          <DeleteAccountCard userRole={user.role} />
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3 text-xs text-slate-600">
            <p>Sign in with your SlotCraft AI account to immediately delete your account and personal data:</p>
            <Link
              href="/login"
              className="inline-flex px-4 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-primary-hover"
            >
              Sign in to Delete Account
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
