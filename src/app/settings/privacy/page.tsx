import { DeleteData } from "@/components/DeleteData";
import { Card, SectionTitle } from "@/components/ui";

export const metadata = { title: "Privacy & data" };

export default function Privacy() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-3xl">Privacy & your data</h1>
      <Card>
        <SectionTitle>In plain language</SectionTitle>
        <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink-soft">
          <li><strong className="text-ink">Your original files are not stored.</strong> We read the text from your resume or job description and discard the file.</li>
          <li><strong className="text-ink">We store only what's needed</strong> to interview you: resume text, structured profiles, your answers, scores and reports.</li>
          <li><strong className="text-ink">Only you can see your data.</strong> Database rules prevent any other account from reading it.</li>
          <li><strong className="text-ink">AI processing.</strong> To run the interview, relevant text is sent to our AI provider. We choose providers that state they don't train on API data, and we never use your data to train models without your explicit consent.</li>
          <li><strong className="text-ink">No selling, no ads.</strong> The platform is free and is not funded by your data.</li>
          <li><strong className="text-ink">You're in control.</strong> Delete any part of your data below, at any time.</li>
        </ul>
      </Card>
      <Card><SectionTitle>Delete your data</SectionTitle><DeleteData /></Card>
    </div>
  );
}
