import { useLanguage } from "./Language";
export default function ReviewCard({
  fields,
  fee,
  simulated = false,
}: {
  fields: [string, string][];
  fee: string;
  simulated?: boolean;
}) {
  const { lang, tr } = useLanguage();
  const number = (v: string) =>
    v.replace(
      /(\d+)\.(\d+)/g,
      (_, i, d) => i + (1.1).toLocaleString(lang)[1] + d,
    );
  return (
    <div className="vaultSummary">
      {fields.map(([key, value]) => (
        <div key={key}>
          <small>{tr(key)}</small>
          {value.startsWith("0x") ? (
            <code>{value}</code>
          ) : (
            <strong>{number(value)}</strong>
          )}
        </div>
      ))}
      <div>
        <small>{tr(simulated ? "Network fee" : "Maximum fee")}</small>
        <b>{number(fee)} tQMS</b>
      </div>
    </div>
  );
}
