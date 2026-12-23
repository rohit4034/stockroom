"use client";
import { useEffect, useRef, useState } from "react";
import { X, ArrowUpRight } from "lucide-react";
import {
  parseRecord,
  categories,
  type Entity,
  type LedgerRecord,
  type Vehicle,
} from "@/lib/model";
import { save, saveVehicleWithPhoto } from "@/lib/data";
import Image from "next/image";
import { VehiclePhoto } from "./vehicle-photo";
export interface EditSpec {
  entity: Entity;
  record?: LedgerRecord;
  vehicle?: Vehicle;
}
export function RecordForm({
  entity,
  record,
  vehicle,
  onClose,
  onSaved,
}: { onClose: () => void; onSaved: () => void } & EditSpec) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [photo, setPhoto] = useState<{ file: File; preview: string }>();
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [checkingPhoto, setCheckingPhoto] = useState(false);
  const previewRef = useRef("");
  const selection = useRef(0);
  useEffect(
    () => () => {
      selection.current++;
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );
  async function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const request = ++selection.current;
    setPhotoError("");
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 4 * 1024 * 1024
    ) {
      setPhotoError("Choose a JPG, PNG or WebP image up to 4 MB.");
      event.target.value = "";
      return;
    }
    setCheckingPhoto(true);
    try {
      const decoded = await createImageBitmap(file);
      decoded.close();
      if (request !== selection.current) return;
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = URL.createObjectURL(file);
      setPhoto({ file, preview: previewRef.current });
      setRemovePhoto(false);
    } catch {
      if (request === selection.current)
        setPhotoError(
          "This file could not be read as an image. Choose another photo.",
        );
    } finally {
      if (request === selection.current) setCheckingPhoto(false);
    }
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const values = (record || {}) as unknown as Record<
    string,
    string | number | null
  >;
  const singular =
    entity === "vehicles" ? "vehicle" : entity === "costs" ? "cost" : "sale";
  const field = (
    key: string,
    label: string,
    type = "text",
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label>
      {label}
      <input
        name={key}
        type={type}
        required
        defaultValue={values[key] ?? ""}
        {...extra}
      />
    </label>
  );
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = parseRecord(entity, new FormData(e.currentTarget));
      if (entity === "vehicles")
        await saveVehicleWithPhoto(
          payload,
          record as Vehicle | undefined,
          photo?.file,
          removePhoto,
        );
      else await save(entity, payload, record);
      onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save");
      setBusy(false);
    }
  }
  return (
    <dialog
      className="record-dialog"
      ref={dialog}
      aria-labelledby="form-title"
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">THE TRANSACTION RECORD</span>
            <h2 id="form-title">
              {record ? "Edit" : "Add"} {singular}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close form"
          >
            <X />
          </button>
        </div>
        <p className="muted">
          {vehicle
            ? `${vehicle.stock_number} · ${vehicle.make} ${vehicle.model}`
            : "Record the acquisition. Every cost stays connected to this vehicle."}
        </p>
        <div className="fields">
          {entity === "vehicles" ? (
            <>
              {field("stock_number", "Stock number", "text", { maxLength: 40 })}
              {field("make", "Make", "text", { maxLength: 80 })}
              {field("model", "Model", "text", { maxLength: 120 })}
              {field("model_year", "Model year", "number", {
                min: 1950,
                max: 2100,
                step: 1,
              })}
              {field("mileage_km", "Mileage (km)", "number", {
                min: 0,
                step: 1,
              })}
              {field("acquired_on", "Acquisition date", "date", {
                max: new Date().toISOString().slice(0, 10),
              })}
              {field("purchase_price", "Purchase price (AED)", "number", {
                min: 0,
                step: ".01",
              })}
              {field("asking_price", "Asking price (AED)", "number", {
                min: 0,
                step: ".01",
              })}
              <div className="full photo-field">
                <label>
                  Vehicle photo <span className="muted">(optional)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={choosePhoto}
                    disabled={busy || checkingPhoto}
                    aria-describedby="photo-help"
                  />
                </label>
                <p id="photo-help" className="muted">
                  JPG, PNG or WebP · up to 4 MB. Saved privately with your
                  vehicle.
                </p>
                {(photo || (values.image_path && !removePhoto)) && (
                  <div className="upload-preview">
                    {photo ? (
                      <Image
                        src={photo.preview}
                        alt="Selected vehicle photo preview"
                        fill
                        unoptimized
                        sizes="300px"
                      />
                    ) : (
                      <VehiclePhoto vehicle={record as Vehicle} />
                    )}
                  </div>
                )}
                {(photo || (values.image_path && !removePhoto)) && (
                  <button
                    type="button"
                    className="text-danger"
                    disabled={busy}
                    onClick={() => {
                      selection.current++;
                      if (previewRef.current)
                        URL.revokeObjectURL(previewRef.current);
                      previewRef.current = "";
                      setPhoto(undefined);
                      setRemovePhoto(true);
                      setPhotoError("");
                    }}
                  >
                    Remove photo
                  </button>
                )}
                {checkingPhoto && <p role="status">Checking photo…</p>}
                {photoError && (
                  <p className="error" role="alert">
                    {photoError}
                  </p>
                )}
              </div>
              <label className="full">
                Notes <span className="muted">(optional)</span>
                <textarea
                  name="notes"
                  maxLength={2000}
                  rows={3}
                  defaultValue={values.notes ?? ""}
                />
              </label>
            </>
          ) : (
            <>
              <input
                type="hidden"
                name="vehicle_id"
                value={vehicle?.id || String(values.vehicle_id || "")}
              />
              {entity === "costs" ? (
                <>
                  <label>
                    Category
                    <select
                      name="category"
                      defaultValue={values.category || "inspection"}
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c[0].toUpperCase() + c.slice(1)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {field("amount", "Amount (AED)", "number", {
                    min: 0.01,
                    step: ".01",
                  })}
                  {field("incurred_on", "Cost date", "date", {
                    min: vehicle?.acquired_on,
                    max: new Date().toISOString().slice(0, 10),
                  })}
                  {field("description", "Description / invoice", "text", {
                    maxLength: 240,
                  })}
                </>
              ) : (
                <>
                  {field("sold_on", "Sale date", "date", {
                    min: vehicle?.acquired_on,
                    max: new Date().toISOString().slice(0, 10),
                  })}
                  {field("sale_price", "Sale proceeds (AED)", "number", {
                    min: 0.01,
                    step: ".01",
                  })}
                  {field("reference", "Sale reference", "text", {
                    maxLength: 120,
                  })}
                  <p className="form-note">
                    Saving a sale removes this vehicle from unsold stock and
                    includes its gross profit in the sale-period report.
                  </p>
                </>
              )}
            </>
          )}
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="dialog-footer">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="primary"
            disabled={busy || checkingPhoto || !!photoError}
          >
            {busy ? "Saving…" : record ? "Save changes" : `Add ${singular}`}
            <ArrowUpRight size={15} />
          </button>
        </div>
      </form>
    </dialog>
  );
}
