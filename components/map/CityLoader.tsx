import { useTranslation } from "@/lib/i18n";

export default function CityLoader({ line }: { line: string }) {
  const tr = useTranslation();
  return (
    <div className="city-loader" role="status">
      {tr(line)}
    </div>
  );
}
