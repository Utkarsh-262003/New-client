"use client";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Button,
  DataList,
  Dialog,
  Icon,
  Note,
  PageHead,
  Sample,
  SectionHead,
  Segmented,
  SelectField,
  Spread,
  Status,
  Tag,
} from "@/components/ui";
import { Illo } from "@/components/viz";
import { PhoneArt } from "@/components/tools/PhoneArt";
import { QueryParam } from "@/components/tools/QueryParam";
import { getPhone, PHONES, type Phone } from "@/lib/data/phones";
import { PLAN_BY_ID, PLANS, type PlanId } from "@/lib/data/plans";
import { money } from "@/lib/format";
import { perLinePrice } from "@/lib/pricing";
import { cartAdd, newCartLine, useCart, useHydrated } from "@/lib/store";
import s from "./phones.module.css";

type Brand = "all" | "Apple" | "Samsung" | "Google" | "Motorola";
type Condition = "any" | "New" | "Renewed";
type Sort = "low" | "high";

const BRANDS: { value: Brand; label: string }[] = [
  { value: "all", label: "All brands" },
  { value: "Apple", label: "Apple" },
  { value: "Samsung", label: "Samsung" },
  { value: "Google", label: "Google" },
  { value: "Motorola", label: "Motorola" },
];

function Swatches({
  phone,
  value,
  onChange,
  name,
}: {
  phone: Phone;
  value: string;
  onChange: (color: string) => void;
  name: string;
}) {
  return (
    <fieldset className={s.swatches}>
      <legend className="visually-hidden">Colour for {phone.name}</legend>
      {phone.colors.map((c) => (
        <label key={c.name} className={s.swatch} title={c.name}>
          <input type="radio" name={name} value={c.name} checked={value === c.name} onChange={() => onChange(c.name)} aria-label={c.name} />
          <span className={s.swatchDot} style={{ background: c.swatch }} aria-hidden />
        </label>
      ))}
      <span className={s.swatchName} aria-hidden>
        {value}
      </span>
    </fieldset>
  );
}

export function PhonesClient() {
  const router = useRouter();
  const cart = useCart();
  const hydrated = useHydrated();
  const [brand, setBrand] = useState<Brand>("all");
  const [condition, setCondition] = useState<Condition>("any");
  const [sort, setSort] = useState<Sort>("low");
  const [colors, setColors] = useState<Record<string, string>>(() => Object.fromEntries(PHONES.map((p) => [p.id, p.colors[0].name])));
  const [openId, setOpenIdState] = useState<string | null>(null);
  const openRef = useRef<string | null>(null);
  const setOpenId = useCallback((id: string | null) => {
    openRef.current = id;
    setOpenIdState(id);
  }, []);
  const [planId, setPlanId] = useState<PlanId>("plus");
  const [cartError, setCartError] = useState<string | null>(null);

  const list = useMemo(() => {
    const filtered = PHONES.filter((p) => (brand === "all" || p.brand === brand) && (condition === "any" || p.condition === condition));
    return filtered.sort((a, b) => (sort === "low" ? a.price - b.price : b.price - a.price) || a.name.localeCompare(b.name));
  }, [brand, condition, sort]);

  const setColor = (id: string, color: string) => setColors((c) => ({ ...c, [id]: color }));

  const open = (id: string) => {
    setOpenId(id);
    setCartError(null);
    window.history.replaceState(null, "", `?phone=${encodeURIComponent(id)}`);
  };

  // The dialog can report a close more than once (cancel + close); only act on the first.
  const close = useCallback(() => {
    if (openRef.current === null) return;
    setOpenId(null);
    window.history.replaceState(null, "", window.location.pathname);
  }, [setOpenId]);

  const onQuery = useCallback(
    (value: string | null) => {
      if (value && getPhone(value)) {
        setOpenId(value);
        setCartError(null);
      } else if (value === null) {
        setOpenId(null);
      }
    },
    [setOpenId],
  );

  const phone = openId ? getPhone(openId) : undefined;
  const lineCount = Math.min(5, (hydrated ? cart.lines.length : 0) + 1);

  const add = () => {
    if (!phone) return;
    if (cart.lines.length >= 5) {
      setCartError("Your cart already has 5 lines, the most one order can hold. Remove a line in your cart first.");
      return;
    }
    const color = colors[phone.id];
    cartAdd([newCartLine(planId, { device: { kind: "buy", phoneId: phone.id, name: phone.name, price: phone.price, color } })]);
    router.push("/cart");
  };

  const reset = () => {
    setBrand("all");
    setCondition("any");
  };

  return (
    <>
      <QueryParam name="phone" onValue={onQuery} />
      <PageHead
        kicker="Phones"
        title={
          <>
            Unlocked 5G phones, <span className="hl">paid once</span>.
          </>
        }
        deck="Every phone here works on our 5G network and supports eSIM. You pay the price you see — no financing, no credit check, no contract."
        art={<Illo name="phone" />}
      />

      <section className={`page ${s.shop}`} aria-labelledby="shop-title">
        <h2 id="shop-title" className="visually-hidden">
          Shop phones
        </h2>
        <div className={s.filters}>
          <div className={s.filterGroup}>
            <span className={s.filterLabel} aria-hidden>
              Brand
            </span>
            <Segmented label="Brand" value={brand} onChange={setBrand} options={BRANDS} />
          </div>
          <div className={s.filterGroup}>
            <span className={s.filterLabel} aria-hidden>
              Condition
            </span>
            <Segmented
              label="Condition"
              value={condition}
              onChange={setCondition}
              options={[
                { value: "any", label: "Any" },
                { value: "New", label: "New" },
                { value: "Renewed", label: "Renewed" },
              ]}
            />
          </div>
          <SelectField
            label="Sort by"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            options={[
              { value: "low", label: "Price: low to high" },
              { value: "high", label: "Price: high to low" },
            ]}
            className={s.sort}
          />
        </div>

        <p className={s.count} role="status" aria-live="polite">
          <span className="tnum">{list.length}</span> {list.length === 1 ? "phone" : "phones"}
          <span className={s.countNote}>· Sample prices, paid in full</span>
        </p>

        {list.length === 0 ? (
          <div className={s.empty}>
            <Icon name="search" size={24} />
            <p>No phones match those filters yet. Try another brand or condition.</p>
            <Button variant="secondary" size="sm" onClick={reset}>
              Show all phones
            </Button>
          </div>
        ) : (
          <ul className={s.grid}>
            {list.map((p) => {
              const color = colors[p.id];
              const swatch = p.colors.find((c) => c.name === color)?.swatch ?? p.colors[0].swatch;
              return (
                <li key={p.id} className={s.tile}>
                  <div className={s.artWell} onClick={() => open(p.id)}>
                    <PhoneArt shape={p.shape} color={swatch} />
                  </div>
                  <div className={s.tileTags}>
                    {p.condition === "Renewed" ? <Tag tone="solid">Renewed</Tag> : <Tag>New</Tag>}
                    {p.esim ? <Tag tone="accent">eSIM</Tag> : null}
                    {p.fiveG ? <Tag>5G</Tag> : null}
                  </div>
                  <div className={s.tileBody}>
                    <p className={s.brand}>{p.brand}</p>
                    <h3 className={s.name}>{p.name}</h3>
                    <p className={s.blurb}>{p.blurb}</p>
                    <ul className={s.specs} aria-label="Key specs">
                      <li>{p.storage}</li>
                      <li>{p.screen}</li>
                      <li>{p.camera} camera</li>
                      <li>{p.battery}</li>
                    </ul>
                    <Swatches phone={p} value={color} onChange={(c) => setColor(p.id, c)} name={`tile-color-${p.id}`} />
                  </div>
                  <div className={s.tileFoot}>
                    <p className={s.price}>
                      <span className="tnum">{money(p.price)}</span>
                      <Sample>Sample</Sample>
                    </p>
                    <Button size="sm" variant="secondary" icon="arrowRight" onClick={() => open(p.id)} aria-label={`Choose ${p.name}`}>
                      Choose
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={`page ${s.notes}`} aria-labelledby="phones-notes-title">
        <SectionHead
          id="phones-notes-title"
          kicker="Plain English"
          title={
            <>
              Buying a phone, <span className="hl">without the catch</span>
            </>
          }
        />
        <Spread
          margin={
            <>
              <Note n={1}>Prices on this demo are sample figures, not an offer. Sales tax is estimated at checkout.</Note>
              <Note n={2}>Renewed phones are inspected, graded A and come with a 1-year warranty.</Note>
            </>
          }
        >
          <div className={s.promise}>
            <div className={s.promiseItem}>
              <Icon name="card" size={22} />
              <h3>Paid in full, once</h3>
              <p>No monthly device payments, no financing and no credit check. The phone is yours the moment it ships.</p>
            </div>
            <div className={s.promiseItem}>
              <Icon name="lock" size={22} />
              <h3>Unlocked from day one</h3>
              <p>Every phone we sell is unlocked. Take it to any carrier, any time — we won&apos;t hold it hostage.</p>
            </div>
            <div className={s.promiseItem}>
              <Icon name="phone" size={22} />
              <h3>Already have a phone?</h3>
              <p>Most unlocked phones from the last few years work with us.</p>
              <Button href="/bring-your-phone" variant="link">
                Check yours in seconds
              </Button>
            </div>
          </div>
        </Spread>
      </section>

      <Dialog open={Boolean(phone)} onClose={close} title={phone ? phone.name : "Phone"}>
        {phone ? (
          <PhoneDetail
            phone={phone}
            color={colors[phone.id]}
            onColor={(c) => setColor(phone.id, c)}
            planId={planId}
            onPlan={setPlanId}
            lineCount={lineCount}
            cartError={cartError}
            onAdd={add}
            ready={hydrated}
          />
        ) : null}
      </Dialog>
    </>
  );
}

function PhoneDetail({
  phone,
  color,
  onColor,
  planId,
  onPlan,
  lineCount,
  cartError,
  onAdd,
  ready,
}: {
  phone: Phone;
  color: string;
  onColor: (c: string) => void;
  planId: PlanId;
  onPlan: (id: PlanId) => void;
  lineCount: number;
  cartError: string | null;
  onAdd: () => void;
  ready: boolean;
}) {
  const swatch = phone.colors.find((c) => c.name === color)?.swatch ?? phone.colors[0].swatch;
  const plan = PLAN_BY_ID[planId];
  const perLine = perLinePrice(planId, lineCount);
  return (
    <div className={s.detail}>
      <div className={s.detailArt}>
        <PhoneArt shape={phone.shape} color={swatch} />
      </div>
      <div className={s.detailHead}>
        <p className={s.brand}>
          {phone.brand} · {phone.condition}
        </p>
        <p className={s.detailPrice}>
          <span className="tnum">{money(phone.price)}</span>
          <Sample />
        </p>
        <p className={s.blurb}>{phone.blurb}</p>
      </div>

      <div className={s.detailBlock}>
        <p className={s.blockLabel}>Colour</p>
        <Swatches phone={phone} value={color} onChange={onColor} name={`dialog-color-${phone.id}`} />
      </div>

      <DataList
        rows={[
          { label: "Storage", value: phone.storage },
          { label: "Screen", value: phone.screen },
          { label: "Camera", value: phone.camera },
          { label: "Battery", value: phone.battery },
          { label: "5G", value: phone.fiveG ? "Yes" : "No" },
          { label: "eSIM", value: phone.esim ? "Yes, set up in minutes" : "Physical SIM" },
          { label: "Condition", value: phone.condition === "Renewed" ? "Renewed, grade A, 1-year warranty" : "New, unlocked" },
        ]}
      />

      <div className={s.detailBlock}>
        <p className={s.blockLabel}>Plan for this line</p>
        <Segmented
          label="Plan for this line"
          value={planId}
          onChange={onPlan}
          options={PLANS.map((p) => ({ value: p.id, label: p.name, sub: `${money(perLinePrice(p.id, lineCount))}/mo` }))}
        />
        <p className={s.blockHint}>
          {lineCount > 1
            ? `Per-line price with ${lineCount} lines in your cart, before autopay credit.`
            : "Price for one line, before autopay credit. More lines cost less each."}
        </p>
      </div>

      <DataList
        rows={[
          { label: `${phone.name}, ${color}`, value: <span className="tnum">{money(phone.price)} once</span> },
          { label: `${plan.name} plan · ${plan.data}`, value: <span className="tnum">{money(perLine)}/mo</span> },
        ]}
      />

      {cartError ? <Status tone="error">{cartError}</Status> : null}
      <Button block size="lg" onClick={onAdd} icon="arrowRight" disabled={!ready}>
        <span className={s.labelLong}>Add phone + plan to cart</span>
        <span className={s.labelShort}>Add to cart</span>
      </Button>
      <p className={s.fine}>
        <Icon name="info" size={16} />
        <span>Sample prices. Paid in full at checkout — no financing, no credit check, no contract.</span>
      </p>
    </div>
  );
}
