"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, Plus, ArrowUpRight, Trash2 } from "lucide-react";
import { detail } from "@/lib/data";
import {
  money,
  preciseMoney,
  dateLabel,
  type Entity,
  type LedgerRecord,
} from "@/lib/model";
import { VehiclePhoto } from "./vehicle-photo";
import type { EditSpec } from "./record-form";
export function VehicleDetail({
  id,
  onBack,
  onEdit,
  onDelete,
}: {
  id: string;
  onBack: () => void;
  onEdit: (spec: EditSpec) => void;
  onDelete: (entity: Entity, record: LedgerRecord) => void;
}) {
  const [data, setData] = useState<Awaited<ReturnType<typeof detail>>>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    detail(id)
      .then((value) => {
        if (active) setData(value);
      })
      .catch((reason) => {
        if (active) setError(reason.message);
      });
    return () => {
      active = false;
    };
  }, [id, retry]);
  if (error)
    return (
      <div className="error" role="alert">
        {error}
        <button
          onClick={() => {
            setError("");
            setRetry((r) => r + 1);
          }}
        >
          Retry
        </button>
        <button onClick={onBack}>Back to stock</button>
      </div>
    );
  if (!data)
    return (
      <div
        className="skeleton detail-skeleton"
        role="status"
        aria-label="Loading vehicle ledger"
      />
    );
  const { vehicle: v, costs, sale } = data;
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={15} />
        Back to inventory
      </button>
      <div className="detail-hero">
        <div className="detail-photo">
          <VehiclePhoto vehicle={v} />
          <span className="reference-label">
            {v.image_path
              ? "Your vehicle photo"
              : "Model reference · trim, year and color may differ"}
          </span>
        </div>
        <div className="detail-intro">
          <span className="eyebrow">
            {v.stock_number} /{" "}
            {v.status === "sold" ? "COMPLETED SALE" : "IN STOCK"}
          </span>
          <h1>
            {v.make}
            <br />
            {v.model}
          </h1>
          <p>
            {v.model_year} · {v.mileage_km.toLocaleString()} km · acquired{" "}
            {dateLabel(v.acquired_on)}
          </p>
          <div className="detail-actions">
            <button
              className="secondary"
              onClick={() => onEdit({ entity: "vehicles", record: v })}
            >
              Edit vehicle <ArrowUpRight size={15} />
            </button>
            <button
              className="icon-button"
              aria-label="Delete vehicle"
              onClick={() => onDelete("vehicles", v)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </div>
      </div>
      <div className="detail-metrics">
        {[
          { label: "Purchase price", value: money(v.purchase_price) },
          { label: "Recorded costs", value: money(v.preparation_cost) },
          { label: "Total vehicle cost", value: money(v.total_cost) },
          {
            label: sale
              ? "Realized gross profit"
              : "Asking price · not proceeds",
            value: money(sale ? v.gross_profit : v.asking_price),
          },
        ].map((m) => (
          <div key={m.label}>
            <span>{m.label}</span>
            <strong>{m.value}</strong>
          </div>
        ))}
      </div>
      <div className="detail-ledger">
        <section className="panel">
          <div className="panel-title">
            <div>
              <span className="eyebrow">EVERY DIRHAM, ACCOUNTED FOR</span>
              <h2>Cost ledger</h2>
            </div>
            <button
              className="secondary"
              onClick={() => onEdit({ entity: "costs", vehicle: v })}
            >
              <Plus size={15} />
              Add cost
            </button>
          </div>
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table>
              <thead>
                <tr>
                  <th>Date / category</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {costs.map((cost) => (
                  <tr key={cost.id}>
                    <td>
                      {dateLabel(cost.incurred_on)}
                      <small>{cost.category}</small>
                    </td>
                    <td>{cost.description}</td>
                    <td>{preciseMoney(cost.amount)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          onClick={() =>
                            onEdit({
                              entity: "costs",
                              record: cost,
                              vehicle: v,
                            })
                          }
                          aria-label={`Edit cost ${cost.description}`}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => onDelete("costs", cost)}
                          aria-label={`Delete cost ${cost.description}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!costs.length && (
            <div className="chart-empty">
              No preparation costs recorded. Add an invoice to complete the
              picture.
            </div>
          )}
          <div className="ledger-total">
            <span>Total recorded costs</span>
            <strong>{preciseMoney(v.preparation_cost)}</strong>
          </div>
        </section>
        <section className="panel sale-panel">
          <span className="eyebrow">
            {sale ? "THE COMPLETED DEAL" : "THE NEXT CHAPTER"}
          </span>
          <h2>{sale ? "Sale breakdown" : "Still on the floor."}</h2>
          {sale ? (
            <>
              <div className="sale-price">{money(sale.sale_price)}</div>
              <p className="muted">
                {dateLabel(sale.sold_on)} · {sale.reference}
              </p>
              <dl>
                <div>
                  <dt>Purchase + recorded costs</dt>
                  <dd>{money(v.total_cost)}</dd>
                </div>
                <div>
                  <dt>Gross profit</dt>
                  <dd className={v.gross_profit! < 0 ? "negative" : "positive"}>
                    {money(v.gross_profit)}
                  </dd>
                </div>
                <div>
                  <dt>Gross margin</dt>
                  <dd>{v.gross_margin}%</dd>
                </div>
                <div>
                  <dt>Time to sell</dt>
                  <dd>{v.days_held} days</dd>
                </div>
              </dl>
              <div className="detail-actions">
                <button
                  className="secondary"
                  onClick={() =>
                    onEdit({ entity: "sales", record: sale, vehicle: v })
                  }
                >
                  Edit sale
                </button>
                <button
                  className="text-danger"
                  onClick={() => onDelete("sales", sale)}
                >
                  Remove sale
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="days-number">
                {v.days_held}
                <span>days in stock</span>
              </div>
              <p className="muted">
                The asking price is {money(v.asking_price)}. Profit is
                recognized here only after you record a sale.
              </p>
              <button
                className="primary"
                onClick={() => onEdit({ entity: "sales", vehicle: v })}
              >
                Record sale <ArrowUpRight size={16} />
              </button>
            </>
          )}
          <p className="fine-print">
            Vehicle gross profit excludes overhead, financing and taxes. Late
            cost entries recalculate the original sale&apos;s profit.
          </p>
        </section>
      </div>
      {v.notes && (
        <div className="notes">
          <span className="eyebrow">VEHICLE NOTES</span>
          <p>{v.notes}</p>
        </div>
      )}
    </>
  );
}
