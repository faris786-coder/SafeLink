import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** Fire-and-forget tactile feedback; silently no-ops on devices/browsers without haptics. */
export function tapFeedback(style: ImpactStyle = ImpactStyle.Light) {
  Haptics.impact({ style }).catch(() => {});
}

export function successFeedback() {
  Haptics.notification({ type: NotificationType.Success }).catch(() => tapFeedback(ImpactStyle.Medium));
}
