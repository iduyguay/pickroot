import { useState } from 'react';
import { Ban, Crosshair, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import { aisles, columns, entrance, nodes, rows, shelves } from './warehouse';
import type { Route } from './routing';

export const aisleLabel = (from: string, to: string) => {
  const [column, row] = from.split(':').map(Number);
  return from[0] === to[0]
    ? `Vertical aisle ${column + 1}, row ${row + 1}`
    : `Cross aisle ${row + 1}, section ${column + 1}`;
};

type Props = {
  route: Route | null;
  preview?: string[];
  blocked: ReadonlySet<string>;
  picked: ReadonlySet<string>;
  selected: string | null;
  products: Record<string, string>;
  onBlock: (id: string) => void;
  onSelect: (id: string | null) => void;
  onReset: () => void;
};

export function WarehouseMap({
  route,
  preview,
  blocked,
  picked,
  selected,
  products,
  onBlock,
  onSelect,
  onReset,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const path = route?.path
    .map((id) => {
      const { x, y } = nodes.get(id)!;
      return `${x},${y}`;
    })
    .join(' ');
  const segments =
    route?.path.slice(1).map((to, index) => ({ from: route.path[index], to })) ?? [];
  const directedSegments = new Map(
    segments.map(({ from, to }) => [`${from}-${to}`, { from, to }]),
  );
  const arrows = [...directedSegments.values()].filter(
    ({ from, to }) => !directedSegments.has(`${to}-${from}`),
  );
  const visibleWidth = 612 / zoom;
  const visibleHeight = 440 / zoom;
  const focus = shelves.find((shelf) => shelf.id === selected);
  const centerX = Math.min(
    612 - visibleWidth / 2,
    Math.max(visibleWidth / 2, focus ? focus.x + 56 : 306),
  );
  const centerY = Math.min(
    440 - visibleHeight / 2,
    Math.max(visibleHeight / 2, focus ? focus.y + 25 : 220),
  );
  const start = nodes.get(entrance)!;
  return (
    <section className="panel map-panel" aria-labelledby="map-heading">
      <div className="panel-head map-head">
        <h2 id="map-heading">Floor plan</h2>
        <div className="map-actions">
          {blocked.size > 0 && (
            <span className="closure-count" role="status">
              {blocked.size} closed
            </span>
          )}
          <button
            className={`button small ${editing ? 'active-danger' : 'secondary'}`}
            type="button"
            aria-pressed={editing}
            onClick={() => setEditing(!editing)}
          >
            <Ban size={16} />
            <span>{editing ? 'Finish editing' : 'Block aisles'}</span>
          </button>
        </div>
      </div>
      {preview && (
        <div className="preview-notice" role="status">
          Preview · {route?.distance} m round trip. Green markers show which aisles would
          reopen.
        </div>
      )}
      {editing && (
        <div className="map-notice" role="status">
          Select an aisle on the map to open or close it.
        </div>
      )}
      <div className="map-stage">
        <svg
          className="warehouse"
          viewBox={`${centerX - visibleWidth / 2} ${centerY - visibleHeight / 2} ${visibleWidth} ${visibleHeight}`}
          aria-label="Interactive warehouse floor plan"
        >
          <defs>
            <pattern
              id="closure-stripes"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="7" height="7" fill="#f5dca4" />
              <rect width="2.6" height="7" fill="#955029" />
            </pattern>
          </defs>
          <rect x="40" y="25" width="532" height="386" fill="#fafaf8" />
          <path d="M 55 411 H 40 V 25 H 572 V 411 H 90" fill="none" stroke="#a8a7a0" />
          <path d="M 55 408 H 43 V 28 H 569 V 408 H 90" fill="none" stroke="#dfded7" />
          <g className="map-index" aria-hidden="true">
            {columns.slice(0, -1).map((x, index) => (
              <text key={x} x={x + 78} y="16" textAnchor="middle">
                {String(index + 1).padStart(2, '0')}
              </text>
            ))}
            {rows.slice(0, -1).map((y, index) => (
              <text key={y} x="24" y={y + 48} textAnchor="middle">
                {'ABCD'[index]}
              </text>
            ))}
          </g>
          {aisles.map(({ id, from, to }) => {
            const a = nodes.get(from)!;
            const b = nodes.get(to)!;
            return (
              <line
                key={id}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#efeee9"
                strokeWidth="13"
                strokeLinecap="round"
              />
            );
          })}
          {path && (
            <polyline
              points={path}
              fill="none"
              stroke="var(--map-route)"
              strokeDasharray={preview ? '9 6' : undefined}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <g aria-hidden="true" pointerEvents="none">
            {arrows.map(({ from, to }) => {
              const a = nodes.get(from)!;
              const b = nodes.get(to)!;
              const x = (a.x + b.x) / 2;
              const y = (a.y + b.y) / 2;
              const rotation = a.x === b.x ? (a.y < b.y ? 90 : -90) : a.x < b.x ? 0 : 180;
              return (
                <path
                  key={`${from}-${to}`}
                  transform={`translate(${x} ${y}) rotate(${rotation})`}
                  d="M -3 -3.7 L 1.4 0 L -3 3.7"
                  fill="none"
                  stroke="white"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}
          </g>
          {shelves.map(({ id, x, y, product, access }) => {
            const collected = picked.has(id);
            const stop = (route?.stops.indexOf(id) ?? -1) + 1;
            const node = nodes.get(access)!;
            const shelfEdge = node.x < x ? x : x + 112;
            return (
              <g
                key={id}
                className={`rack ${selected === id ? 'selected' : ''} ${collected ? 'collected' : ''}`}
                role="button"
                tabIndex={editing ? -1 : 0}
                aria-label={`Shelf ${id}, ${products[id] ?? product}${stop ? `, stop ${stop}` : ''}${collected ? ', picked' : ''}`}
                aria-pressed={selected === id}
                onClick={() => !editing && onSelect(selected === id ? null : id)}
                onKeyDown={(event) => {
                  if (!editing && ['Enter', ' '].includes(event.key)) {
                    event.preventDefault();
                    onSelect(selected === id ? null : id);
                  }
                }}
              >
                {stop > 0 && (
                  <path
                    d={`M ${node.x} ${node.y} V ${y + 26} H ${shelfEdge}`}
                    fill="none"
                    stroke="var(--map-route)"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />
                )}
                <rect
                  className="rack-body"
                  x={x}
                  y={y}
                  width="112"
                  height="52"
                  rx="2"
                  fill={stop ? '#e9effd' : '#f2f0eb'}
                  stroke={stop ? '#94a8d4' : '#b7b3a9'}
                />
                <path
                  d={`M ${x} ${y + 9} h 112 m -112 34 h 112 M ${x + 36} ${y} v 9 m 40 -9 v 9 M ${x + 36} ${y + 43} v 9 m 40 -9 v 9`}
                  stroke={stop ? '#b9c8e8' : '#d6d2c9'}
                />
                <text
                  x={x + 56}
                  y={y + 31}
                  textAnchor="middle"
                  fill={stop ? '#274584' : '#514f4a'}
                  className="rack-label"
                  fontSize="15"
                  fontWeight="700"
                >
                  {id}
                </text>
                {collected ? (
                  <g transform={`translate(${x + 102} ${y + 4})`} aria-hidden="true">
                    <circle r="11" fill="#087451" stroke="#fff" strokeWidth="2" />
                    <path
                      d="M -5 0 L -1 4 L 5 -4"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ) : (
                  stop > 0 && (
                    <>
                      <circle
                        cx={x + 102}
                        cy={y + 4}
                        r="11"
                        fill="var(--map-route)"
                        stroke="#fff"
                        strokeWidth="2"
                      />
                      <text
                        x={x + 102}
                        y={y + 8}
                        fill="white"
                        fontSize="11"
                        textAnchor="middle"
                        fontWeight="750"
                      >
                        {stop}
                      </text>
                    </>
                  )
                )}
              </g>
            );
          })}
          <circle
            cx={start.x}
            cy={start.y}
            r="9"
            fill="var(--map-route)"
            stroke="white"
            strokeWidth="3"
          />
          <text
            x={start.x}
            y={429}
            textAnchor="middle"
            fill="#4e514e"
            fontSize="11"
            fontWeight="750"
          >
            ENTRANCE
          </text>
          <g aria-hidden="true" className="map-scale">
            <path
              d="M 467 424 v 5 h 80 v -5 M 507 429 v -5"
              fill="none"
              stroke="currentColor"
            />
            <text x="467" y="420">
              0
            </text>
            <text x="500" y="420">
              10
            </text>
            <text x="532" y="420">
              20 m
            </text>
          </g>
          {aisles.map(({ id, from, to }) => {
            const a = nodes.get(from)!;
            const b = nodes.get(to)!;
            const closed = blocked.has(id);
            const proposed = preview?.includes(id);
            if (!editing && !closed) return null;
            const x = (a.x + b.x) / 2;
            const y = (a.y + b.y) / 2;
            return (
              <g
                key={id}
                className="aisle-target"
                role={editing ? 'button' : undefined}
                tabIndex={editing ? 0 : undefined}
                aria-label={editing ? aisleLabel(from, to) : undefined}
                aria-pressed={editing ? closed : undefined}
                onClick={() => editing && onBlock(id)}
                onKeyDown={(event) => {
                  if (editing && ['Enter', ' '].includes(event.key)) {
                    event.preventDefault();
                    onBlock(id);
                  }
                }}
              >
                <title>
                  {aisleLabel(from, to)}
                  {proposed ? ' (proposed reopening)' : closed ? ' (closed)' : ''}
                </title>
                <rect
                  x={x - 21}
                  y={y - 21}
                  width="42"
                  height="42"
                  rx="6"
                  fill="transparent"
                />
                {closed && !proposed && (
                  <rect
                    x={x - (a.x === b.x ? 10 : 20)}
                    y={y - (a.x === b.x ? 20 : 10)}
                    width={a.x === b.x ? 20 : 40}
                    height={a.x === b.x ? 40 : 20}
                    fill="url(#closure-stripes)"
                    stroke="#955029"
                  />
                )}
                <circle
                  className="closure-marker"
                  cx={x}
                  cy={y}
                  r={closed ? 10 : 7}
                  fill={proposed ? '#087451' : closed ? '#b63b35' : '#fff'}
                  stroke={closed ? '#fff' : '#858b99'}
                  strokeWidth="1.5"
                />
                {closed && (
                  <path
                    d={
                      proposed
                        ? `M ${x - 4} ${y} l 3 3 l 5 -6`
                        : `M ${x - 3} ${y - 3} l 6 6 m -6 0 l 6 -6`
                    }
                    stroke="white"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="map-footer">
        <div className="map-distance" role="status">
          <strong>{route ? `${route.distance} m` : 'No route'}</strong>
          <span>{preview ? 'Preview' : route ? 'Round trip' : 'Reopen an aisle'}</span>
        </div>
        <div className="legend">
          <span>
            <i className="legend-route" /> {preview ? 'Preview route' : 'Pick route'}
          </span>
          <span>
            <i className="legend-rack" /> Shelf
          </span>
          <span>
            <i className="legend-closed" /> Blocked
          </span>
        </div>
        <div className="map-tools" aria-label="Map controls">
          {blocked.size > 0 && (
            <button
              className="icon-button reset"
              aria-label="Clear blocked aisles"
              title="Clear blocked aisles"
              onClick={onReset}
            >
              <RotateCcw size={15} />
            </button>
          )}
          <button
            className="icon-button"
            title="Zoom out"
            aria-label="Zoom out"
            disabled={zoom === 1}
            onClick={() => setZoom((value) => value - 0.25)}
          >
            <Minus size={16} />
          </button>
          <button
            className="icon-button"
            title="Reset zoom"
            aria-label="Reset zoom"
            onClick={() => setZoom(1)}
          >
            <Crosshair size={16} />
          </button>
          <button
            className="icon-button"
            title="Zoom in"
            aria-label="Zoom in"
            disabled={zoom === 1.5}
            onClick={() => setZoom((value) => value + 0.25)}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      {focus && (
        <div className="shelf-detail" role="status">
          <MapPin size={15} /> <b>{focus.id}</b> {products[focus.id] ?? focus.product}
        </div>
      )}
    </section>
  );
}
