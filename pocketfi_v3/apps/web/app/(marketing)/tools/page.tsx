import { Shell } from "@/components/Shell";

const tools = ["FIRE", "SIP", "Step-up SIP", "EMI", "Net worth", "Emergency fund", "Retirement"];

export default function ToolsPage() {
  return (
    <Shell title="Tools">
      <p>Calculators stay on this page while each tool is moved over. Old calculator URLs redirect here.</p>
      <ul>
        {tools.map((tool) => (
          <li key={tool}>{tool}</li>
        ))}
      </ul>
    </Shell>
  );
}
