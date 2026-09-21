"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import photos from "@/lib/car-photos.json";
import { database, PHOTO_BUCKET } from "@/lib/data";
import type { Vehicle } from "@/lib/model";

export function photoKey(vehicle: Pick<Vehicle, "make" | "model">) {
  const model = vehicle.model.toLowerCase();
  if (vehicle.make === "BMW")
    return model.startsWith("x3")
      ? "bmw-x3"
      : model.startsWith("x5")
        ? "bmw-x5"
        : model.startsWith("3")
          ? "bmw-3"
          : model.startsWith("5")
            ? "bmw-5"
            : "";
  if (vehicle.make === "Mercedes-Benz")
    return model.startsWith("glc")
      ? "mercedes-glc"
      : model.startsWith("c ")
        ? "mercedes-c"
        : model.startsWith("e ")
          ? "mercedes-e"
          : "";
  if (vehicle.make === "Porsche")
    return model.startsWith("macan")
      ? "porsche-macan"
      : model.startsWith("cayenne")
        ? "porsche-cayenne"
        : "";
  if (vehicle.make === "Audi")
    return model.startsWith("q5")
      ? "audi-q5"
      : model.startsWith("q7")
        ? "audi-q7"
        : model.startsWith("a5")
          ? "audi-a5"
          : "";
  return "";
}
export function VehiclePhoto({
  vehicle,
}: {
  vehicle: Pick<Vehicle, "make" | "model" | "image_path">;
}) {
  const [failed, setFailed] = useState(false);
  const photo = (photos as Record<string, { src: string; title: string }>)[
    photoKey(vehicle)
  ];
  if (vehicle.image_path)
    return (
      <UploadedPhoto
        key={vehicle.image_path}
        path={vehicle.image_path}
        label={`${vehicle.make} ${vehicle.model} uploaded vehicle photo`}
      />
    );
  return photo && !failed ? (
    <Image
      className="vehicle-photo"
      src={photo.src}
      alt={`${vehicle.make} ${vehicle.model} model reference; exact year, trim and color may differ`}
      fill
      sizes="(max-width:600px) 90vw, (max-width:1100px) 40vw, 25vw"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="photo-unavailable">
      <Camera size={23} />
      <span>Photo unavailable</span>
    </span>
  );
}

function UploadedPhoto({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    database()!
      .storage.from(PHOTO_BUCKET)
      .download(path)
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data) {
          setFailed(true);
          return;
        }
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);
  if (failed)
    return (
      <span className="photo-unavailable">
        <Camera size={23} />
        <span>Photo could not load</span>
        <span>Refresh to retry</span>
      </span>
    );
  return url ? (
    <Image
      className="vehicle-photo"
      src={url}
      alt={label}
      fill
      unoptimized
      sizes="(max-width:600px) 90vw, 40vw"
      onError={() => setFailed(true)}
    />
  ) : (
    <span
      className="photo-loading skeleton"
      role="status"
      aria-label="Loading vehicle photo"
    />
  );
}
