"use client";

import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { KeepAwake } from "@capacitor-community/keep-awake";

export async function keepScreenAwake(enable: boolean): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      if (enable) {
        await KeepAwake.keepAwake();
      } else {
        await KeepAwake.allowSleep();
      }
      return enable;
    } catch {
      return false;
    }
  }
  return false;
}

export async function shareTextNativeOrWeb(title: string, text: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({
        title,
        text,
        dialogTitle: title,
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title, text });
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
