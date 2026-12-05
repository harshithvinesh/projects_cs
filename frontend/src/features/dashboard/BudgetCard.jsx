import { Wallet } from 'lucide-react';
import Card from '../../components/ui/Card';

// Monthly budget card (spec: docs/superpowers/specs/2026-12-05-budget-weather-design.md). Placeholder
// until the card itself lands; keeps the v2 layout's top slot working.
export default function BudgetCard() {
  return (
    <Card className="budget-card" title={<>Monthly <em>budget</em></>} icon={Wallet}>
      <p className="mono">Coming up</p>
    </Card>
  );
}
