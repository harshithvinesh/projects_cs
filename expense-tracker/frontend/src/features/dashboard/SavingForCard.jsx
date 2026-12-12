import { useState } from "react";
import { Check, Pencil, Plus, ShoppingBag } from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Modal from "../../components/ui/Modal";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { errorMessage, fieldErrors } from "../../api/client";
import { formatINR, paiseToInput, rupeesToPaise } from "../../lib/money";
import { useCategories } from "../quick-add/useCategories";
import { thisMonthKey } from "./useBudget";
import { usePlannedBuyMutations, usePlannedBuys } from "./usePlannedBuys";
import SeasonJar from "./SeasonJar";
import "../quick-add/forms.css";
import "./budget.css";
import "./saving.css";

// Saving for (spec: docs/superpowers/specs/2026-12-10-planned-buys-design.md): bigger buys saved up
// month by month. A set-aside counts only once the owner ticks it; buying records the expense once.

const Money = ({ paise }) => <span className="num">{formatINR(paise)}</span>;

function byLabel(key) {
  const date = new Date(`${key}-01T00:00:00Z`);
  const sameYear = key.slice(0, 4) === thisMonthKey().slice(0, 4);
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    ...(sameYear ? {} : { year: "2-digit" }),
    timeZone: "UTC",
  }).format(date);
}

const monthsAhead = (n) => {
  const [y, m] = thisMonthKey().split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

function FormError({ mutation }) {
  if (!mutation.isError || Object.keys(fieldErrors(mutation.error)).length)
    return null;
  return (
    <p className="form-error" role="alert">
      {errorMessage(mutation.error)}
    </p>
  );
}

/** One amount to confirm: this month's set-aside, or the price actually paid. */
function AmountForm({ label, start, submitLabel, mutation, onSubmit }) {
  const [amount, setAmount] = useState(() => paiseToInput(start));
  const [error, setError] = useState(null);
  function submit(e) {
    e.preventDefault();
    const paise = rupeesToPaise(amount);
    if (!paise) return setError("Enter an amount like 20000");
    setError(null);
    onSubmit(paise);
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field
        label={label}
        error={
          error ||
          fieldErrors(mutation.error).amountPaise ||
          fieldErrors(mutation.error).paidPaise
        }
      >
        {(props) => (
          <div className="input-prefix">
            <span aria-hidden="true">₹</span>
            <input
              {...props}
              className="input input--amount num"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        )}
      </Field>
      <FormError mutation={mutation} />
      <Button
        type="submit"
        loading={mutation.isPending}
        className="form__submit"
      >
        {submitLabel}
      </Button>
    </form>
  );
}

/** Add or edit an item. Mounted only while open, so it starts fresh. */
function ItemForm({ item, mutations, onDone, onBought }) {
  const categories = useCategories();
  const save = item ? mutations.update : mutations.create;
  const [form, setForm] = useState(() => ({
    name: item?.name ?? "",
    price: item ? paiseToInput(item.pricePaise) : "",
    buyBy:
      item && item.buyBy >= thisMonthKey()
        ? item.buyBy
        : monthsAhead(item ? 0 : 3),
    categoryId: item?.categoryId ?? "",
  }));
  const [errors, setErrors] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (name) => (e) =>
    setForm((f) => ({ ...f, [name]: e.target.value }));
  const options = (categories.data || []).filter((c) => c.kind === "EXPENSE");

  function submit(e) {
    e.preventDefault();
    const pricePaise = rupeesToPaise(form.price);
    const next = {};
    if (!form.name.trim()) next.name = "What are you saving for? e.g. Laptop";
    if (!pricePaise) next.pricePaise = "Enter a price like 60000";
    if (!form.buyBy) next.buyBy = "Pick the month you want to buy it";
    setErrors(next);
    if (Object.keys(next).length) return;
    const body = {
      name: form.name.trim(),
      pricePaise,
      buyBy: form.buyBy,
      categoryId: form.categoryId || null,
    };
    save.mutate(item ? { id: item.id, ...body } : body, {
      onSuccess: onDone,
      onError: (err) => setErrors(fieldErrors(err)),
    });
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="What is it" error={errors.name}>
        {(props) => (
          <input
            {...props}
            className="input"
            placeholder="Laptop, bike service…"
            value={form.name}
            onChange={set("name")}
            maxLength={60}
          />
        )}
      </Field>
      <div className="form__row">
        <Field label="Price" error={errors.pricePaise}>
          {(props) => (
            <div className="input-prefix">
              <span aria-hidden="true">₹</span>
              <input
                {...props}
                className="input input--amount num"
                inputMode="decimal"
                placeholder="0"
                value={form.price}
                onChange={set("price")}
              />
            </div>
          )}
        </Field>
        <Field label="Buy by" error={errors.buyBy}>
          {(props) => (
            <input
              {...props}
              type="month"
              className="input"
              min={thisMonthKey()}
              max={monthsAhead(60)}
              value={form.buyBy}
              onChange={set("buyBy")}
            />
          )}
        </Field>
      </div>
      <Field label="Category" error={errors.categoryId}>
        {(props) => (
          <select
            {...props}
            className="input"
            value={form.categoryId}
            onChange={set("categoryId")}
          >
            <option value="">
              {categories.isPending ? "Loading…" : "Choose later"}
            </option>
            {options.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <FormError mutation={save} />
      <Button type="submit" loading={save.isPending} className="form__submit">
        {item ? "Save" : "Add"}
      </Button>
      {item && (
        <div className="saving-form__more">
          <Button type="button" variant="ghost" size="sm" onClick={onBought}>
            Bought it
          </Button>
          {confirmDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              loading={mutations.remove.isPending}
              onClick={() =>
                mutations.remove.mutate(item.id, { onSuccess: onDone })
              }
            >
              Delete it and its set-asides?
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </Button>
          )}
          <FormError mutation={mutations.remove} />
        </div>
      )}
    </form>
  );
}

function Row({ item, mutations, onOpen, onNotice }) {
  const pct = Math.min(
    100,
    Math.round((item.savedPaise / item.pricePaise) * 100),
  );
  const undo = (m) =>
    m.mutate(item.id, { onError: (err) => onNotice(errorMessage(err)) });
  const months =
    item.monthsLeft === 1 ? "this month" : `${item.monthsLeft} months left`;
  let action;
  if (item.status === "bought") {
    action = (
      <button
        type="button"
        className="saving-tile__done"
        onClick={() => undo(mutations.undoBought)}
        aria-label={`Undo buying ${item.name}`}
      >
        <Check size={14} aria-hidden="true" /> Bought · undo
      </button>
    );
  } else if (item.tickedPaise !== null) {
    action = (
      <button
        type="button"
        className="saving-tile__done"
        onClick={() => undo(mutations.undoSetAside)}
        aria-label={`Undo this month's set-aside for ${item.name}`}
      >
        <Check size={14} aria-hidden="true" />{" "}
        <Money paise={item.tickedPaise} /> set aside this month
      </button>
    );
  } else if (item.status === "ready") {
    action = (
      <Button
        size="sm"
        className="saving-tile__action"
        onClick={() => onOpen({ kind: "bought", item })}
      >
        Bought it
      </Button>
    );
  } else {
    action = (
      <Button
        size="sm"
        variant="secondary"
        className="saving-tile__action"
        onClick={() => onOpen({ kind: "set-aside", item })}
      >
        Set aside <Money paise={item.plannedPaise} />
      </Button>
    );
  }
  return (
    <li className={`saving-tile saving-tile--${item.status}`}>
      <SeasonJar
        id={item.id}
        frac={item.savedPaise / item.pricePaise}
        bought={item.status === "bought"}
      />
      <div className="saving-tile__main">
        <div className="saving-tile__head">
          <span className="saving-tile__name">{item.name}</span>
          {item.status !== "bought" && (
            <button
              type="button"
              className="saving-tile__edit"
              onClick={() => onOpen({ kind: "edit", item })}
              aria-label={`Edit ${item.name}`}
            >
              <Pencil size={14} aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="saving-tile__meta mono">
          {item.status === "late" ? "past buy-by" : `by ${byLabel(item.buyBy)}`}
          {item.status === "saving" && ` · ${months}`}
          {item.status === "ready" && " · ready"}
        </p>
        <div className="saving-tile__progress">
          <div
            className="saving-tile__bar"
            role="img"
            aria-label={`${pct}% saved`}
          >
            <span style={{ width: `${pct}%` }} />
          </div>
          <span className="saving-tile__pct mono">{pct}%</span>
        </div>
        <p className="saving-tile__saved">
          <Money paise={item.savedPaise} /> <span>of</span>{" "}
          <Money paise={item.pricePaise} />
        </p>
        {action}
      </div>
    </li>
  );
}

export default function SavingForCard() {
  const list = usePlannedBuys();
  const mutations = usePlannedBuyMutations();
  const [open, setOpen] = useState(null); // { kind: 'add' | 'edit' | 'set-aside' | 'bought', item? }
  const [notice, setNotice] = useState(null);
  const close = () => setOpen(null);
  const items = list.data?.items ?? [];
  const thisMonth = items
    .filter((i) => i.status !== "bought")
    .reduce((s, i) => s + (i.tickedPaise ?? i.plannedPaise), 0);

  let modal = null;
  if (open?.kind === "add" || open?.kind === "edit") {
    modal = (
      <Modal
        open
        onClose={close}
        title={
          open.kind === "add"
            ? "Save up for something"
            : `Edit ${open.item.name}`
        }
      >
        <ItemForm
          item={open.item}
          mutations={mutations}
          onDone={close}
          onBought={() => setOpen({ kind: "bought", item: open.item })}
        />
      </Modal>
    );
  } else if (open?.kind === "set-aside") {
    modal = (
      <Modal open onClose={close} title={`Set aside for ${open.item.name}`}>
        <AmountForm
          label="Moved aside this month"
          start={open.item.plannedPaise}
          submitLabel="Set aside"
          mutation={mutations.setAside}
          onSubmit={(amountPaise) =>
            mutations.setAside.mutate(
              { id: open.item.id, amountPaise },
              { onSuccess: close },
            )
          }
        />
      </Modal>
    );
  } else if (open?.kind === "bought") {
    modal = (
      <Modal open onClose={close} title={`Bought ${open.item.name}`}>
        <AmountForm
          label="Price you paid"
          start={open.item.pricePaise}
          submitLabel="Record it"
          mutation={mutations.bought}
          onSubmit={(paidPaise) =>
            mutations.bought.mutate(
              { id: open.item.id, paidPaise },
              { onSuccess: close },
            )
          }
        />
      </Modal>
    );
  }

  return (
    <Card
      className="budget-card saving-card"
      label="Planned buys"
      title="Saving for"
      icon={ShoppingBag}
      action={
        list.isSuccess ? (
          <div className="saving-card__head">
            {thisMonth > 0 && (
              <span className="saving-card__total">
                <span className="mono">this month</span>
                <Money paise={thisMonth} />
              </span>
            )}
            <Button
              size="sm"
              variant="ghost"
              icon={Plus}
              onClick={() => setOpen({ kind: "add" })}
            >
              Add
            </Button>
          </div>
        ) : null
      }
    >
      {list.isPending ? (
        <>
          <Skeleton width="100%" height={18} />
          <Skeleton width="70%" height={14} />
        </>
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={list.refetch} compact />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nothing planned yet"
          action={
            <Button size="sm" onClick={() => setOpen({ kind: "add" })}>
              Add a planned buy
            </Button>
          }
        >
          Planning a bigger buy? Add it and save up month by month.
        </EmptyState>
      ) : (
        <div className="saving-card__body">
          <ul className="saving-list">
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                mutations={mutations}
                onOpen={setOpen}
                onNotice={setNotice}
              />
            ))}
          </ul>
          {notice && (
            <p className="form-error" role="alert">
              {notice}
            </p>
          )}
        </div>
      )}
      {modal}
    </Card>
  );
}
