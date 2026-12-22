import { useRoles } from '../../app/useRoles';
import Modal from '../../components/ui/Modal';
import TransactionForm from './TransactionForm';
import ConsultationForm from './ConsultationForm';

const TABS = [
  { mode: 'EXPENSE', label: 'Expense' },
  { mode: 'INCOME', label: 'Income' },
  { mode: 'CONSULTATION', label: 'Session' },
];

// mode: null (closed) | 'EXPENSE' | 'INCOME' | 'CONSULTATION'
export default function QuickAddModal({ mode, onModeChange, onClose }) {
  const { clients } = useRoles();
  // Without Clients there's no Session, unless a home-screen shortcut opened it.
  const tabs = TABS.filter((tab) => tab.mode !== 'CONSULTATION' || clients || mode === 'CONSULTATION');
  const titles = { EXPENSE: 'Add an expense', INCOME: 'Add income', CONSULTATION: 'Log a session' };
  return (
    <Modal open={Boolean(mode)} onClose={onClose} title={titles[mode] || 'Add'}>
      <div className="segmented" role="tablist" aria-label="What are you adding?">
        {tabs.map((tab) => (
          <button
            key={tab.mode}
            type="button"
            role="tab"
            aria-selected={mode === tab.mode}
            onClick={() => onModeChange(tab.mode)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {mode === 'CONSULTATION' ? (
        <ConsultationForm onDone={onClose} />
      ) : mode ? (
        <TransactionForm key={mode} type={mode} onDone={onClose} />
      ) : null}
    </Modal>
  );
}
