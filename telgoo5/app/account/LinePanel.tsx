"use client";
import { useState, type FormEvent } from "react";
import { Button, IconButton, Panel, Sample, Status, TextField } from "@/components/ui";
import { RingMeter } from "@/components/viz";
import { LineStatusTag } from "@/components/self-service";
import { PLAN_BY_ID } from "@/lib/data/plans";
import { date, money, phone } from "@/lib/format";
import { updateLine, type Account, type Line } from "@/lib/store";
import {
  EXT,
  PRIORITY_GB,
  dataAllowance,
  daysLeft,
  hotspotAllowance,
  lineMonthly,
  patchExtMap,
  readExt,
  topupFor,
  type PendingPlanMap,
  type SuspendMap,
} from "@/lib/self-service";
import type { DialogKind } from "./Dashboard";
import s from "./account.module.css";

const nf = new Intl.NumberFormat("en-US");
const gb = (n: number) => `${Math.round(n * 10) / 10}`;

export function LinePanel({
  account,
  line,
  ext,
  open,
}: {
  account: Account;
  line: Line;
  ext: Record<string, unknown>;
  open: (kind: DialogKind, lineId: string) => void;
}) {
  const plan = PLAN_BY_ID[line.planId];
  const unlimited = !Number.isFinite(plan.dataGb);
  const allowance = dataAllowance(line, ext);
  const topup = topupFor(ext, line);
  const hotspot = hotspotAllowance(line);
  const left = daysLeft(line.renewsOn);
  const pendingPlan = readExt<PendingPlanMap>(ext, EXT.pendingPlan, {})[line.id];
  const suspended = readExt<SuspendMap>(ext, EXT.suspended, {})[line.id];
  const titleId = `line-${line.id}-title`;

  return (
    <Panel as="article" className={s.line} aria-labelledby={titleId} data-status={line.status}>
      <div className={s.lineTop}>
        <div className={s.lineIdent}>
          <Nickname account={account} line={line} titleId={titleId} />
          <p className={s.lineNumber}>{phone(line.number)}</p>
          <div className={s.lineTags}>
            <LineStatusTag status={line.status} />
            <span className={s.lineMeta}>
              {line.sim === "esim" ? "eSIM" : "SIM card"}
              {line.deviceName ? ` · ${line.deviceName}` : ""}
            </span>
          </div>
        </div>
        <dl className={s.lineFacts}>
          <div>
            <dt>Plan</dt>
            <dd>
              {plan.name}
              <span className={s.factSub}>
                <span className="tnum">{money(lineMonthly(account, line.id))}</span>/mo <Sample>Sample</Sample>
              </span>
            </dd>
          </div>
          <div>
            <dt>Renews</dt>
            <dd>
              {date(line.renewsOn)}
              <span className={s.factSub}>{left === 0 ? "Today" : `${left} day${left === 1 ? "" : "s"} left`}</span>
            </dd>
          </div>
        </dl>
      </div>

      {pendingPlan ? (
        <Status>
          Switching to <strong>{PLAN_BY_ID[pendingPlan.planId].name}</strong> on {date(line.renewsOn)}. You keep {plan.name} until then.{" "}
          <button type="button" className={s.inlineLink} onClick={() => patchExtMap(EXT.pendingPlan, line.id, null)}>
            Cancel the switch
          </button>
        </Status>
      ) : null}
      {line.status === "pending" ? (
        <Status tone="warn">
          This SIM card hasn&apos;t been activated yet. Pop it in your phone, then activate it — it takes about five minutes.
        </Status>
      ) : null}
      {line.status === "suspended" ? (
        <Status tone="warn">
          Suspended {suspended ? `— reported ${suspended.reason} on ${date(suspended.at)}` : ""}. Calls, texts and data are off; the number is still
          yours.
        </Status>
      ) : null}

      <div className={s.meters} role="list" aria-label={`Usage this cycle for ${line.nickname}`}>
        <div className={s.meterCell} role="listitem">
          <RingMeter
            size={108}
            value={line.usage.dataGb}
            max={unlimited ? PRIORITY_GB : allowance}
            unlimited={unlimited}
            label={`${gb(line.usage.dataGb)}`}
            sub={unlimited ? "GB used" : `of ${gb(allowance)} GB`}
            ariaLabel={
              unlimited
                ? `Data: ${gb(line.usage.dataGb)} GB used, unlimited, ${PRIORITY_GB} GB priority`
                : `Data: ${gb(line.usage.dataGb)} of ${gb(allowance)} GB used`
            }
          />
          <p className={s.meterCaption}>
            {unlimited ? "Data · unlimited" : "Data"}
            {unlimited ? <span className={s.meterExtra}>of {PRIORITY_GB} GB priority</span> : null}
            {topup ? <span className={s.meterExtra}>+{topup} GB top-up</span> : null}
          </p>
        </div>
        <div className={s.meterCell} role="listitem">
          <RingMeter
            size={108}
            value={hotspot ? line.usage.hotspotGb : 0}
            max={hotspot || 1}
            label={hotspot ? gb(line.usage.hotspotGb) : "—"}
            sub={hotspot ? `of ${hotspot} GB` : "not included"}
            ariaLabel={hotspot ? `Hotspot: ${gb(line.usage.hotspotGb)} of ${hotspot} GB used` : "Hotspot not included on this plan"}
          />
          <p className={s.meterCaption}>Hotspot</p>
        </div>
        <div className={s.meterCell} role="listitem">
          <RingMeter
            size={108}
            value={line.usage.talkMin}
            max={1}
            unlimited
            label={nf.format(line.usage.talkMin)}
            sub="minutes"
            ariaLabel={`Talk: ${line.usage.talkMin} minutes, unlimited`}
          />
          <p className={s.meterCaption}>Talk · unlimited</p>
        </div>
        <div className={s.meterCell} role="listitem">
          <RingMeter
            size={108}
            value={line.usage.texts}
            max={1}
            unlimited
            label={nf.format(line.usage.texts)}
            sub="texts"
            ariaLabel={`Texts: ${line.usage.texts}, unlimited`}
          />
          <p className={s.meterCaption}>Text · unlimited</p>
        </div>
      </div>

      <div className={s.lineActions} role="group" aria-label={`Actions for ${line.nickname}`}>
        {line.status === "pending" ? (
          <Button href={`/activate?line=${line.id}`} size="sm" variant="accent" icon="arrowRight">
            Activate this SIM
          </Button>
        ) : null}
        <Button size="sm" variant="quiet" iconLeft="sliders" onClick={() => open("plan", line.id)} disabled={line.status === "suspended"}>
          Change plan
        </Button>
        <Button size="sm" variant="quiet" iconLeft="globe" onClick={() => open("addons", line.id)} disabled={line.status === "suspended"}>
          Add-ons
        </Button>
        {!unlimited ? (
          <Button size="sm" variant="quiet" iconLeft="bolt" onClick={() => open("topup", line.id)} disabled={line.status === "suspended"}>
            Buy 2 GB
          </Button>
        ) : null}
        <Button size="sm" variant="quiet" iconLeft="arrowUpRight" onClick={() => open("pin", line.id)}>
          Transfer PIN
        </Button>
        {line.sim === "esim" && line.status === "active" ? (
          <Button size="sm" variant="quiet" iconLeft="qr" onClick={() => open("qr", line.id)}>
            eSIM QR
          </Button>
        ) : null}
        {line.status !== "pending" ? (
          <Button
            size="sm"
            variant={line.status === "suspended" ? "accent" : "quiet"}
            iconLeft={line.status === "suspended" ? "refresh" : "shield"}
            onClick={() => open("suspend", line.id)}
          >
            {line.status === "suspended" ? "Restore service" : "Lost or stolen"}
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}

function Nickname({ account, line, titleId }: { account: Account; line: Line; titleId: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(line.nickname);
  const [err, setErr] = useState<string | null>(null);

  function save(e: FormEvent) {
    e.preventDefault();
    const v = value.trim();
    if (!v) return setErr("Give the line a name.");
    if (v.length > 24) return setErr("Keep it to 24 characters or fewer.");
    updateLine(account.id, line.id, { nickname: v });
    setEditing(false);
    setErr(null);
  }

  if (editing) {
    return (
      <form className={s.nickForm} onSubmit={save} noValidate>
        <TextField
          label="Line name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={err}
          autoFocus
          maxLength={30}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setEditing(false);
              setValue(line.nickname);
              setErr(null);
            }
          }}
        />
        <div className={s.nickBtns}>
          <Button type="submit" size="sm">
            Save
          </Button>
          <Button
            size="sm"
            variant="quiet"
            onClick={() => {
              setEditing(false);
              setValue(line.nickname);
              setErr(null);
            }}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }
  return (
    <div className={s.nickRow}>
      <h3 id={titleId} className={s.nickname}>
        {line.nickname}
      </h3>
      <IconButton
        icon="edit"
        label={`Rename ${line.nickname}`}
        className={s.nickEdit}
        onClick={() => {
          setValue(line.nickname);
          setEditing(true);
        }}
      />
    </div>
  );
}
