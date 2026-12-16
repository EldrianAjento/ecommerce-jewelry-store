"use client";

import { useActionState, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
  type AddressActionResult,
} from "@/features/account/address-actions";
import {
  formatRegionDisplay,
  SHIPPING_REGION_LABELS,
  type SavedCustomerAddress,
} from "@/features/account/types";
import { SHIPPING_ZONE_CODES } from "@/features/catalog/schemas";

interface AddressManagerProps {
  addresses: SavedCustomerAddress[];
  defaultRecipientName?: string;
  defaultPhone?: string;
}

const INITIAL_ACTION_STATE: AddressActionResult = {
  status: "idle",
  message: "",
};

const FIELD_INPUT_CLASS =
  "h-11 w-full rounded-md border-sand bg-ivory px-3.5 text-sm text-obsidian placeholder:text-taupe/75 focus-visible:border-gold focus-visible:ring-gold/40 sm:text-base";

const LABEL_PRESETS = ["Home", "Office", "Condo / Lobby", "Gift Recipient"] as const;

function AddressCardActions({ address }: { address: SavedCustomerAddress }) {
  const [defaultState, defaultAction, settingDefault] = useActionState(
    setDefaultAddressAction,
    INITIAL_ACTION_STATE
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteAddressAction,
    INITIAL_ACTION_STATE
  );

  const errorMessage =
    defaultState.status === "error"
      ? defaultState.message
      : deleteState.status === "error"
        ? deleteState.message
        : null;

  return (
    <div className="mt-4 space-y-2 border-t border-sand/70 pt-3.5">
      <div className="flex flex-wrap items-center gap-2">
        {!address.isDefault ? (
          <form action={defaultAction}>
            <input type="hidden" name="addressId" value={address.id} />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={settingDefault || deleting}
              className="h-9 border-gold/60 bg-ivory px-3 text-xs text-obsidian hover:bg-champagne"
            >
              <Star className="mr-1.5 size-3.5 text-gold-deep" aria-hidden="true" />
              {settingDefault ? "Updating..." : "Set as Default"}
            </Button>
          </form>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Default checkout address
          </span>
        )}

        <form action={deleteAction} className="ml-auto">
          <input type="hidden" name="addressId" value={address.id} />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            disabled={deleting || settingDefault}
            aria-label={`Remove ${address.label} address`}
            className="h-9 px-2.5 text-xs text-taupe hover:bg-burgundy/10 hover:text-burgundy"
          >
            <Trash2 className="mr-1.5 size-3.5" aria-hidden="true" />
            {deleting ? "Removing..." : "Remove"}
          </Button>
        </form>
      </div>

      {errorMessage ? (
        <p role="alert" className="text-xs text-burgundy">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

export function AddressManager({
  addresses,
  defaultRecipientName = "",
  defaultPhone = "",
}: AddressManagerProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [formOpen, setFormOpen] = useState(addresses.length === 0);
  const [labelValue, setLabelValue] = useState("Home");

  const [createState, createAction, isCreating] = useActionState<
    AddressActionResult,
    FormData
  >(async (prev, formData) => {
    const res = await createAddressAction(prev, formData);
    if (res.status === "success") {
      formRef.current?.reset();
      setLabelValue("Home");
      setFormOpen(false);
    }
    return res;
  }, INITIAL_ACTION_STATE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
            Saved Philippine Shipping Addresses
          </h1>
          <p className="mt-1.5 text-sm text-taupe sm:text-base">
            Save addresses for one-tap checkout autofill. Stored strictly under
            your authenticated profile via Row-Level Security.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setFormOpen((open) => !open)}
          variant={formOpen ? "outline" : "default"}
          className={
            formOpen
              ? "h-11 border-sand bg-ivory px-4 text-xs tracking-[0.14em] text-obsidian uppercase hover:bg-champagne sm:text-sm"
              : "h-11 bg-obsidian px-4 text-xs tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90 sm:text-sm"
          }
        >
          {formOpen ? (
            <>
              <X className="mr-2 size-4" aria-hidden="true" />
              Close Form
            </>
          ) : (
            <>
              <Plus className="mr-2 size-4" aria-hidden="true" />
              Add Address
            </>
          )}
        </Button>
      </div>

      {createState.status === "success" ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-emerald/30 bg-emerald/5 p-4 text-sm text-emerald"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{createState.message}</span>
        </div>
      ) : null}

      {formOpen ? (
        <section
          aria-labelledby="add-address-heading"
          className="rounded-md border border-sand bg-alabaster p-5 sm:p-7"
        >
          <div className="border-b border-sand/80 pb-3.5">
            <h2
              id="add-address-heading"
              className="font-serif text-xl font-medium text-obsidian sm:text-2xl"
            >
              Add Philippine Shipping Address
            </h2>
            <p className="mt-1 text-xs text-taupe sm:text-sm">
              Used for insured courier handoff and one-tap autofill at checkout.
            </p>
          </div>

          <form
            ref={formRef}
            action={createAction}
            className="mt-5 space-y-4 sm:space-y-5"
          >
            <div className="space-y-2">
              <Label htmlFor="addr-label" className="text-sm font-medium text-obsidian">
                Address Label
              </Label>
              <div className="flex flex-wrap gap-2">
                {LABEL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={labelValue === preset}
                    onClick={() => setLabelValue(preset)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      labelValue === preset
                        ? "border-obsidian bg-obsidian text-ivory"
                        : "border-sand bg-ivory text-obsidian hover:bg-champagne"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <Input
                id="addr-label"
                name="label"
                required
                maxLength={40}
                value={labelValue}
                onChange={(e) => setLabelValue(e.target.value)}
                placeholder="Home"
                className={FIELD_INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-recipient"
                  className="text-sm font-medium text-obsidian"
                >
                  Recipient Full Name
                </Label>
                <Input
                  id="addr-recipient"
                  name="recipientName"
                  required
                  autoComplete="name"
                  defaultValue={defaultRecipientName}
                  placeholder="Clara Santos"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-phone"
                  className="text-sm font-medium text-obsidian"
                >
                  Philippine Mobile Number
                </Label>
                <Input
                  id="addr-phone"
                  name="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  defaultValue={defaultPhone}
                  placeholder="+63 917 123 4567"
                  className={FIELD_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="addr-street1"
                className="text-sm font-medium text-obsidian"
              >
                Street Address / House or Building
              </Label>
              <Input
                id="addr-street1"
                name="streetLine1"
                required
                autoComplete="address-line1"
                placeholder="Unit 14B, One Rockwell West Tower"
                className={FIELD_INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-street2"
                  className="text-sm font-medium text-obsidian"
                >
                  Subdivision / Landmark (Optional)
                </Label>
                <Input
                  id="addr-street2"
                  name="streetLine2"
                  autoComplete="address-line2"
                  placeholder="Rockwell Center"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-barangay"
                  className="text-sm font-medium text-obsidian"
                >
                  Barangay
                </Label>
                <Input
                  id="addr-barangay"
                  name="barangay"
                  required
                  placeholder="Poblacion"
                  className={FIELD_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-city"
                  className="text-sm font-medium text-obsidian"
                >
                  City / Municipality
                </Label>
                <Input
                  id="addr-city"
                  name="cityMunicipality"
                  required
                  autoComplete="address-level2"
                  placeholder="Makati City"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-province"
                  className="text-sm font-medium text-obsidian"
                >
                  Province
                </Label>
                <Input
                  id="addr-province"
                  name="province"
                  required
                  autoComplete="address-level1"
                  placeholder="Metro Manila"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-region"
                  className="text-sm font-medium text-obsidian"
                >
                  Shipping Region
                </Label>
                <select
                  id="addr-region"
                  name="region"
                  defaultValue="METRO_MANILA"
                  className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40 sm:text-base"
                >
                  {SHIPPING_ZONE_CODES.map((code) => (
                    <option key={code} value={code}>
                      {SHIPPING_REGION_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="addr-postal"
                  className="text-sm font-medium text-obsidian"
                >
                  4-Digit Postal Code
                </Label>
                <Input
                  id="addr-postal"
                  name="postalCode"
                  required
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={4}
                  placeholder="1200"
                  className={FIELD_INPUT_CLASS}
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-obsidian">
              <input
                type="checkbox"
                name="isDefault"
                defaultChecked={addresses.length === 0}
                className="size-4 rounded border-sand accent-obsidian focus-visible:ring-2 focus-visible:ring-gold"
              />
              <span>Set as my default Philippine shipping address</span>
            </label>

            {createState.status === "error" ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-burgundy/40 bg-burgundy/5 p-3.5 text-sm text-burgundy"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{createState.message}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-3 pt-1">
              <Button
                type="submit"
                disabled={isCreating}
                className="h-11 bg-obsidian px-6 text-xs font-medium tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90 sm:text-sm"
              >
                {isCreating ? "Saving Address..." : "Save Philippine Address"}
              </Button>
              {addresses.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFormOpen(false)}
                  className="h-11 border-sand bg-ivory px-5 text-xs tracking-[0.14em] text-obsidian uppercase hover:bg-champagne sm:text-sm"
                >
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </section>
      ) : null}

      {addresses.length === 0 ? (
        <div className="rounded-md border border-sand bg-alabaster p-8 text-center text-sm text-taupe sm:p-10 sm:text-base">
          <MapPin
            className="mx-auto mb-3 size-6 text-gold-deep"
            aria-hidden="true"
          />
          <p className="font-serif text-lg text-obsidian">
            No saved addresses yet
          </p>
          <p className="mt-1">
            Add your primary Philippine delivery address above for faster,
            verified PayMongo checkout.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
          {addresses.map((addr) => (
            <article
              key={addr.id}
              className={`flex flex-col justify-between rounded-md border p-5 text-sm sm:p-6 sm:text-base ${
                addr.isDefault
                  ? "border-gold/70 bg-alabaster shadow-xs"
                  : "border-sand bg-alabaster"
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-obsidian">
                    {addr.label} · {addr.recipientName}
                  </p>
                  {addr.isDefault ? (
                    <span className="rounded-full border border-gold/50 bg-champagne px-2.5 py-0.5 text-[11px] font-medium tracking-[0.14em] text-obsidian uppercase">
                      Default
                    </span>
                  ) : null}
                </div>

                <p className="mt-2 text-sm leading-relaxed text-taupe">
                  {addr.streetLine1}
                  {addr.streetLine2 ? `, ${addr.streetLine2}` : ""}, Brgy.{" "}
                  {addr.barangay}, {addr.cityMunicipality}, {addr.province}{" "}
                  {addr.postalCode}
                </p>
                <p className="mt-1 text-xs font-medium tracking-wider text-gold-deep uppercase">
                  {formatRegionDisplay(addr.region)}
                </p>
                <p className="mt-1.5 text-sm text-taupe">{addr.phone}</p>
              </div>

              <AddressCardActions address={addr} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
