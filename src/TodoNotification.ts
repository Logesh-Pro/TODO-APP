import { requireNativeModule } from "expo-modules-core";

type TodoNotificationModuleType = {
  showPendingNotification(count: number): void;
  removePendingNotification(): void;
};

export default requireNativeModule<TodoNotificationModuleType>(
  "TodoNotification"
);