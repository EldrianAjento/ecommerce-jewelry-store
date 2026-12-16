"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adjustInventoryAction,
  toggleProductFlagAction,
  updateOrderStatusAction,
  type AdminActionResult,
} from "@/features/admin/actions";

const initial: AdminActionResult = { status: "idle", message: "" };

export function ProductFlagToggleForm({
  productId,
  field,
  currentValue,
}: {
  productId: string;
  field: "is_bestseller" | "is_new_arrival";
  currentValue: boolean;
}) {
  const [state, action, pending] = useActionState(
    toggleProductFlagAction,
    initial
  );

  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={String(!currentValue)} />
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={pending}
        className="border-sand"
      >
        {pending ? "..." : currentValue ? "Yes" : "No"}
      </Button>
      {state.status === "error" ? (
        <p role="alert" className="text-[11px] text-burgundy">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

export function InventoryAdjustForm({ variantId }: { variantId: string }) {
  const [state, action, pending] = useActionState(
    adjustInventoryAction,
    initial
  );

  return (
    <form action={action} className="space-y-1.5">
      <input type="hidden" name="variantId" value={variantId} />
      <div className="flex flex-wrap items-center gap-2">
        <Input
          name="delta"
          type="number"
          defaultValue={1}
          min={-500}
          max={500}
          required
          aria-label="Stock delta"
          className="h-9 w-20 border-sand bg-ivory text-xs sm:text-sm"
        />
        <Input
          name="notes"
          defaultValue="Manual KASÉRA stock adjustment"
          aria-label="Adjustment reason"
          placeholder="Reason"
          className="h-9 w-40 border-sand bg-ivory text-xs sm:text-sm"
        />
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={pending}
          className="h-9 border-sand"
        >
          {pending ? "Saving..." : "Apply"}
        </Button>
      </div>
      {state.status === "error" ? (
        <p role="alert" className="text-[11px] text-burgundy">
          {state.message}
        </p>
      ) : null}
      {state.status === "success" ? (
        <p role="status" className="text-[11px] text-emerald">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

export function OrderStatusUpdateForm({
  orderId,
  currentStatus,
  paymentStatus,
  courierName,
  trackingNumber,
}: {
  orderId: string;
  currentStatus: string;
  paymentStatus: string;
  courierName: string;
  trackingNumber: string;
}) {
  const [state, action, pending] = useActionState(
    updateOrderStatusAction,
    initial
  );
  const isPaid = paymentStatus === "paid";

  return (
    <form action={action} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="orderId" value={orderId} />
        <select
          name="status"
          defaultValue={currentStatus}
          disabled={pending}
          aria-label="Order status"
          className="h-9 rounded-md border border-sand bg-ivory px-2.5 text-xs text-obsidian sm:h-10 sm:text-sm"
        >
          <option value="pending_payment">Pending Payment</option>
          {isPaid ? <option value="paid">Paid</option> : null}
          {isPaid ? <option value="processing">Processing</option> : null}
          {isPaid ? <option value="shipped">Shipped</option> : null}
          {isPaid ? <option value="delivered">Delivered</option> : null}
          <option value="cancelled">Cancelled</option>
          {isPaid ? <option value="refunded">Refunded</option> : null}
        </select>
        <Input
          name="courierName"
          defaultValue={courierName}
          disabled={pending}
          placeholder="Courier (LBC/Lalamove)"
          aria-label="Courier name"
          className="h-9 w-36 border-sand bg-ivory text-xs sm:h-10 sm:w-40 sm:text-sm"
        />
        <Input
          name="trackingNumber"
          defaultValue={trackingNumber}
          disabled={pending}
          placeholder="Tracking #"
          aria-label="Tracking number"
          className="h-9 w-36 border-sand bg-ivory text-xs sm:h-10 sm:w-40 sm:text-sm"
        />
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          className="h-9 bg-obsidian px-3.5 text-ivory sm:h-10"
        >
          {pending ? "Saving..." : "Save"}
        </Button>
      </div>
      {state.status === "error" ? (
        <p role="alert" className="text-[11px] text-burgundy">
          {state.message}
        </p>
      ) : null}
      {state.status === "success" ? (
        <p role="status" className="text-[11px] text-emerald">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
