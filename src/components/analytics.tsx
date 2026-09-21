"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
  ReferenceLine,
  PieChart,
  Pie,
} from "recharts";
import { money, type Report } from "@/lib/model";
export function Analytics({ report }: { report: Report }) {
  const max = Math.max(1, ...report.aging.map((b) => b.capital));
  return (
    <>
      <div className="analytics-grid">
        <section className="panel profit-chart">
          <div className="panel-title">
            <div>
              <span className="eyebrow">REALIZED PERFORMANCE</span>
              <h2>What the stock earned.</h2>
            </div>
            <span className="legend">
              <i />
              Gross profit · AED
            </span>
          </div>
          <p className="muted">
            Sale proceeds less purchase price and recorded vehicle costs.
          </p>
          {report.realized.sold ? (
            <div
              className="chart"
              role="img"
              aria-label="Monthly realized gross profit. Exact values below."
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.monthly}
                  margin={{ left: 0, right: 10, top: 25, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="#e7edf4"
                    strokeDasharray="3 4"
                  />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(s) =>
                      new Date(s + "-15").toLocaleString("en-GB", {
                        month: "short",
                      })
                    }
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#53657b", fontSize: 11 }}
                  />
                  <YAxis
                    tickFormatter={(n) => `${n / 1000}k`}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#53657b", fontSize: 10 }}
                  />
                  <Tooltip
                    formatter={(v) => money(Number(v))}
                    labelFormatter={(s) => String(s)}
                    cursor={{ fill: "#f1f5fa" }}
                  />
                  <ReferenceLine y={0} stroke="#aab8c8" />
                  <Bar
                    dataKey="profit"
                    name="Gross profit"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                    isAnimationActive={false}
                  >
                    {report.monthly.map((m) => (
                      <Cell
                        key={m.month}
                        fill={m.profit < 0 ? "#c25444" : "#427cdc"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="chart-empty">
              No sales in this period. Record a sale to see realized profit.
            </div>
          )}
          <details>
            <summary>View monthly figures</summary>
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table>
                <caption>
                  Selected sale period · includes partial boundary months
                </caption>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Sales</th>
                    <th>Proceeds</th>
                    <th>Gross profit</th>
                  </tr>
                </thead>
                <tbody>
                  {report.monthly.map((m) => (
                    <tr key={m.month}>
                      <th>{m.month}</th>
                      <td>{m.count}</td>
                      <td>{money(m.revenue)}</td>
                      <td>{money(m.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
        <section className="panel aging-chart">
          <div className="panel-title">
            <div>
              <span className="eyebrow">CURRENT EXPOSURE</span>
              <h2>Capital has a clock.</h2>
            </div>
          </div>
          <p className="muted">
            Purchase + preparation costs tied up in unsold vehicles.
          </p>
          {report.summary.capital > 0 ? (
            <div
              className="aging-doughnut"
              role="img"
              aria-label="Capital in stock by age: doughnut chart. Exact values below."
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.aging}
                    dataKey="capital"
                    nameKey="band"
                    innerRadius={62}
                    outerRadius={86}
                    paddingAngle={3}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {report.aging.map((band, index) => (
                      <Cell
                        key={band.band}
                        fill={
                          ["#769bca", "#4d78af", "#d2a059", "#b55c37"][index]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => money(Number(value))} />
                </PieChart>
              </ResponsiveContainer>
              <div className="doughnut-total" aria-hidden="true">
                <strong>{money(report.summary.capital, true)}</strong>
                <span>capital in stock</span>
              </div>
            </div>
          ) : (
            <div className="chart-empty">
              No capital tied up in stock. Add an acquisition to see its age
              distribution.
            </div>
          )}
          <div className="age-bars">
            {report.aging.map((band, index) => (
              <div className="age-row" key={band.band}>
                <div>
                  <strong>{band.band}</strong>
                  <span>
                    {band.count} vehicles · {money(band.capital)}
                  </span>
                </div>
                <div className="age-track">
                  <div
                    style={{
                      width: `${(band.capital / max) * 100}%`,
                      background: ["#769bca", "#4d78af", "#d2a059", "#b55c37"][
                        index
                      ],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="aging-note">
            <strong>{report.summary.aging}</strong>
            <span>
              vehicles held 60+ days
              <br />
              <small>Review pricing and preparation status.</small>
            </span>
          </div>
        </section>
      </div>
      <section className="panel make-panel">
        <div className="panel-title">
          <div>
            <span className="eyebrow">KNOW WHAT WORKS</span>
            <h2>Performance by make.</h2>
          </div>
          <span className="muted">Completed sales in the selected period</span>
        </div>
        <div className="make-comparison">
          {report.makes.length > 0 && (
            <div
              className="make-profit-chart"
              role="img"
              aria-label="Realized gross profit by vehicle make: horizontal bar chart. Exact figures in the adjacent table."
              style={{ height: Math.max(240, report.makes.length * 42) }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.makes}
                  layout="vertical"
                  margin={{ left: 0, right: 20, top: 12, bottom: 8 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="#e7edf4"
                    strokeDasharray="3 4"
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(n) => `${n / 1000}k`}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#53657b", fontSize: 10 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="make"
                    width={98}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#53657b", fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(value) => money(Number(value))}
                    cursor={{ fill: "#f1f5fa" }}
                  />
                  <ReferenceLine x={0} stroke="#aab8c8" />
                  <Bar
                    dataKey="profit"
                    name="Realized gross profit"
                    maxBarSize={22}
                    radius={[0, 4, 4, 0]}
                    isAnimationActive={false}
                  >
                    {report.makes.map((make) => (
                      <Cell
                        key={make.make}
                        fill={make.profit < 0 ? "#c25444" : "#427cdc"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table>
              <thead>
                <tr>
                  <th>Make</th>
                  <th>Vehicles sold</th>
                  <th>Realized gross profit</th>
                  <th>Gross margin</th>
                  <th>Average days to sell</th>
                </tr>
              </thead>
              <tbody>
                {report.makes.map((m) => (
                  <tr key={m.make}>
                    <th>{m.make}</th>
                    <td>{m.count}</td>
                    <td className={m.profit < 0 ? "negative" : "positive"}>
                      {money(m.profit)}
                    </td>
                    <td>{m.margin}%</td>
                    <td>{m.days} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {!report.makes.length && (
          <p className="empty-inline">No completed sales to compare.</p>
        )}
        <p className="table-note">
          Small samples are shown explicitly. Gross margin excludes overhead,
          financing and taxes.
        </p>
      </section>
    </>
  );
}
