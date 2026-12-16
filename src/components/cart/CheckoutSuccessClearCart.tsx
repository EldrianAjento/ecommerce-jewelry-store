"use client";

import { useEffect, useRef } from "react";
import { useStore } from "@/components/providers/StoreProvider";

/**
 * Clears the local shopping bag once the server confirms an order is paid.
 */
export function CheckoutSuccessClearCart({ shouldClear }: { shouldClear: boolean }) {
  const { clearCart } = useStore();
  const clearedRef = useRef(false);

  useEffect(() => {
    if (shouldClear && !clearedRef.current) {
      clearedRef.current = true;
      clearCart();
    }
  }, [shouldClear, clearCart]);

  return null;
}
