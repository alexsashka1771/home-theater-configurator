"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { formatMeters, roleLabels, type Configuration } from "@/domain/configurator";
import { getRoomLayout, speakerMarks } from "@/domain/room";
import type { CameraMode } from "./room-scene";

const RoomScene = dynamic(() => import("./room-scene"), { ssr: false });

export function RoomPanel({ configuration }: {
  configuration: Pick<Configuration, "width" | "depth" | "scheme" | "kitId" | "receiverId">;
}) {
  const { width, depth, scheme, kitId, receiverId } = configuration;
  const layout = useMemo(() => getRoomLayout({ width, depth, scheme }), [width, depth, scheme]);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>("overview");
  const [bright, setBright] = useState(false);

  return (
    <section className="panel room-panel" aria-labelledby="room-title">
      <div className="room-heading">
        <h2 id="room-title">Кинозал</h2>
        <p className="room-size">{formatMeters(width)} × {formatMeters(depth)}</p>
      </div>
      <div className="room-stage" data-testid="room-viewport" data-webgl={available ?? "loading"}
        data-camera={available ? cameraMode : undefined}>
        <RoomScene layout={layout} onStatus={setAvailable} kitId={kitId}
          receiverId={receiverId} cameraMode={cameraMode} bright={bright} />
        {available !== true && (
          <p className="room-status" role="status">
            {available === null ? "Загружаем 3D-зал…" : "3D недоступен в этом браузере."}
          </p>
        )}
      </div>
      <div className="room-foot">
        {available && (
          <>
            <div className="room-toolbar">
              <div className="view-options room-camera" role="group" aria-label="Камера">
                <button type="button" aria-pressed={cameraMode === "overview"}
                  onClick={() => setCameraMode("overview")}>Весь зал</button>
                <button type="button" aria-pressed={cameraMode === "seat"}
                  onClick={() => setCameraMode("seat")}>Из кресла</button>
              </div>
              <button className="button button-secondary room-light" type="button"
                onClick={() => setBright((value) => !value)}>
                {bright ? "Приглушить свет" : "Включить свет"}
              </button>
            </div>
            {cameraMode === "overview" && <p className="muted room-help">Перетаскивание поворачивает зал. Колесо или жест двумя пальцами меняют масштаб.</p>}
          </>
        )}
        <details className="room-details" open={available === false || undefined}>
          <summary>Расположение колонок</summary>
          <ul>
            {layout.speakers.map(({ role }) => (
              <li key={role}><span>{speakerMarks[role]}</span>{roleLabels[role]}</li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  );
}
