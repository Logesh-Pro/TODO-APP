import DateTimePicker from "@react-native-community/datetimepicker";
import * as Notifications from "expo-notifications";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Task = {
  id: string;
  title: string;
  deadline: string | null;
  completed: boolean;
  createdAt: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function HomeScreen() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  /*
   * Notification setup
   */
  useEffect(() => {
    async function setupNotifications() {
      const { status } =
        await Notifications.requestPermissionsAsync();


      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(
          "pending-tasks",
          {
            name: "Pending Tasks",
            importance: Notifications.AndroidImportance.DEFAULT,
            sound: null,
            vibrationPattern: [0, 250],
            lockscreenVisibility:
              Notifications.AndroidNotificationVisibility.PUBLIC,
          },
        );
      }
    }

    setupNotifications();
  }, []);

  /*
   * Pending tasks
   */
  const pendingTasks = useMemo(() => {
    return tasks.filter((task) => !task.completed);
  }, [tasks]);

  const pendingCount = pendingTasks.length;

  /*
   * Sorted task list
   *
   * 1. Pending first
   * 2. Completed second
   * 3. Tasks with deadlines first
   * 4. Earliest deadline first
   * 5. No-deadline tasks at bottom
   */
  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }

      if (!a.deadline && !b.deadline) {
        return 0;
      }

      if (!a.deadline) {
        return 1;
      }

      if (!b.deadline) {
        return -1;
      }

      return (
        new Date(a.deadline).getTime() -
        new Date(b.deadline).getTime()
      );
    });
  }, [tasks]);

  /*
   * Show pending tasks in notification
   */
  async function showPendingTasksNotification(
    currentPendingTasks: Task[],
  ) {
    /*
     * Remove old notification first.
     */
    await Notifications.dismissAllNotificationsAsync();

    if (currentPendingTasks.length === 0) {
      return;
    }

    /*
     * Create one line for every pending task.
     *
     * Example:
     *
     * • Buy groceries
     * • Complete assignment
     * • Go to gym
     */
    const taskTitles = currentPendingTasks.map(
      (task, index) => `${index + 1}. ${task.title}`,
    );

    /*
     * Android notification.
     *
     * We are NOT using AndroidNotificationStyle.INBOX
     * because your installed Expo Notifications version
     * does not expose that API.
     *
     * Instead, BigTextStyle is used through the `style`
     * object supported by expo-notifications.
     */
    await Notifications.scheduleNotificationAsync({
      content: {
        title:
          currentPendingTasks.length === 1
            ? "TODO - 1 Pending Task"
            : `TODO - ${currentPendingTasks.length} Pending Tasks`,

        body: taskTitles.join("\n"),

        sound: false,

        sticky: true,

        autoDismiss: false,

        data: {
          type: "pending-tasks",
        },
      },

      trigger: null,
    });
  }

  /*
   * Update notification whenever tasks change.
   */
  useEffect(() => {
    showPendingTasksNotification(pendingTasks);
  }, [pendingTasks]);

  /*
   * Test notification
   */
//   async function sendTestNotification() {
//     await Notifications.scheduleNotificationAsync({
//       content: {
//         title: "TODO - Pending Tasks",
//         body:
//           "This is a test notification.\n\n" +
//           "Your pending tasks will appear here.",
//         sticky: true,
//         autoDismiss: false,
//         sound: false,
//       },
//       trigger: null,
//     });
//   }

  /*
   * Add task
   */
  function openAddTask() {
    setEditingTask(null);
    setTaskTitle("");
    setDeadline(null);
    setShowTaskModal(true);
  }

  /*
   * Edit task
   */
  function openEditTask(task: Task) {
    setEditingTask(task);
    setTaskTitle(task.title);

    if (task.deadline) {
      setDeadline(new Date(task.deadline));
    } else {
      setDeadline(null);
    }

    setShowTaskModal(true);
  }

  /*
   * Save task
   */
  function saveTask() {
    const title = taskTitle.trim();

    if (!title) {
      return;
    }

    const deadlineValue = deadline
      ? deadline.toISOString()
      : null;

    if (editingTask) {
      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.id === editingTask.id
            ? {
                ...task,
                title,
                deadline: deadlineValue,
              }
            : task,
        ),
      );
    } else {
      const newTask: Task = {
        id: Date.now().toString(),
        title,
        deadline: deadlineValue,
        completed: false,
        createdAt: new Date().toISOString(),
      };

      setTasks((currentTasks) => [
        ...currentTasks,
        newTask,
      ]);
    }

    closeTaskModal();
  }

  /*
   * Delete task
   */
  function deleteTask(id: string) {
    setTasks((currentTasks) =>
      currentTasks.filter((task) => task.id !== id),
    );
  }

  /*
   * Complete / uncomplete task
   */
  function toggleTask(id: string) {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === id
          ? {
              ...task,
              completed: !task.completed,
            }
          : task,
      ),
    );
  }

  /*
   * Close modal
   */
  function closeTaskModal() {
    setShowTaskModal(false);
    setEditingTask(null);
    setTaskTitle("");
    setDeadline(null);
    setShowDatePicker(false);
    setShowTimePicker(false);
  }

  /*
   * Date picker
   */
  function handleDateChange(
    event: any,
    selectedDate?: Date,
  ) {
    setShowDatePicker(false);

    if (selectedDate) {
      const newDate = deadline
        ? new Date(deadline)
        : new Date();

      newDate.setFullYear(
        selectedDate.getFullYear(),
      );

      newDate.setMonth(
        selectedDate.getMonth(),
      );

      newDate.setDate(
        selectedDate.getDate(),
      );

      setDeadline(newDate);
    }
  }

  /*
   * Time picker
   */
  function handleTimeChange(
    event: any,
    selectedTime?: Date,
  ) {
    setShowTimePicker(false);

    if (selectedTime) {
      const newDate = deadline
        ? new Date(deadline)
        : new Date();

      newDate.setHours(
        selectedTime.getHours(),
      );

      newDate.setMinutes(
        selectedTime.getMinutes(),
      );

      setDeadline(newDate);
    }
  }

  /*
   * Web deadline picker
   */
  function handleWebDeadlineChange(
    value: string,
  ) {
    if (!value) {
      setDeadline(null);
      return;
    }

    const selectedDate = new Date(value);

    if (!isNaN(selectedDate.getTime())) {
      setDeadline(selectedDate);
    }
  }

  /*
   * Remove deadline
   */
  function removeDeadline() {
    setDeadline(null);
  }

  /*
   * Format deadline
   */
  function formatDeadline(
    deadlineString: string | null,
  ) {
    if (!deadlineString) {
      return "No deadline";
    }

    const date = new Date(deadlineString);

    return date.toLocaleString([], {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  /*
   * Format created date
   */
  function formatCreatedAt(
    createdAt: string,
  ) {
    return new Date(createdAt).toLocaleString(
      [],
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      },
    );
  }

  /*
   * Web datetime value
   */
  function getWebDateTimeValue() {
    if (!deadline) {
      return "";
    }

    const year = deadline.getFullYear();

    const month = String(
      deadline.getMonth() + 1,
    ).padStart(2, "0");

    const day = String(
      deadline.getDate(),
    ).padStart(2, "0");

    const hours = String(
      deadline.getHours(),
    ).padStart(2, "0");

    const minutes = String(
      deadline.getMinutes(),
    ).padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  /*
   * Render task
   */
  function renderTask({
    item,
  }: {
    item: Task;
  }) {
    return (
      <View style={styles.taskCard}>
        <Pressable
          style={[
            styles.checkbox,
            item.completed &&
              styles.checkboxCompleted,
          ]}
          onPress={() =>
            toggleTask(item.id)
          }
        >
          {item.completed && (
            <Text style={styles.checkmark}>
              ✓
            </Text>
          )}
        </Pressable>

        <Pressable
          style={styles.taskContent}
          onPress={() =>
            openEditTask(item)
          }
        >
          <Text
            style={[
              styles.taskTitle,
              item.completed &&
                styles.completedTaskTitle,
            ]}
          >
            {item.title}
          </Text>

          <Text style={styles.deadline}>
            Deadline:{" "}
            {formatDeadline(
              item.deadline,
            )}
          </Text>

          <Text style={styles.createdAt}>
            Added:{" "}
            {formatCreatedAt(
              item.createdAt,
            )}
          </Text>
        </Pressable>

        <Pressable
          style={styles.editButton}
          onPress={() =>
            openEditTask(item)
          }
        >
          <Text style={styles.editText}>
            Edit
          </Text>
        </Pressable>

        <Pressable
          style={styles.deleteButton}
          onPress={() =>
            deleteTask(item.id)
          }
        >
          <Text style={styles.deleteText}>
            Delete
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.heading}>
          My Tasks
        </Text>

        <Text style={styles.count}>
          {pendingCount} pending
        </Text>
      </View>

      {/* Add task */}
      <Pressable
        style={styles.addMainButton}
        onPress={openAddTask}
      >
        <Text
          style={styles.addMainButtonText}
        >
          + Add Task
        </Text>
      </Pressable>

      {tasks.length === 0 ? (
        <View
          style={styles.emptyContainer}
        >
          <Text
            style={styles.emptyTitle}
          >
            No tasks yet
          </Text>

          <Text
            style={styles.emptyText}
          >
            Add your first task above.
          </Text>
        </View>
      ) : (
        <FlatList
          data={sortedTasks}
          keyExtractor={(item) =>
            item.id
          }
          renderItem={renderTask}
          contentContainerStyle={
            styles.list
          }
          showsVerticalScrollIndicator={
            false
          }
        />
      )}

      {/* Add / Edit modal */}
      <Modal
        visible={showTaskModal}
        animationType="slide"
        transparent
        onRequestClose={
          closeTaskModal
        }
      >
        <View
          style={
            styles.modalBackground
          }
        >
          <View style={styles.modal}>
            <Text
              style={
                styles.modalTitle
              }
            >
              {editingTask
                ? "Edit Task"
                : "Add Task"}
            </Text>

            {/* Task */}
            <Text style={styles.label}>
              Task
            </Text>

            <TextInput
              style={
                styles.modalInput
              }
              placeholder="What do you need to do?"
              placeholderTextColor="#888"
              value={taskTitle}
              onChangeText={
                setTaskTitle
              }
              autoFocus
            />

            {/* Deadline */}
            <Text style={styles.label}>
              Deadline
            </Text>

            {Platform.OS === "web" ? (
              <View>
                <input
                  type="datetime-local"
                  value={getWebDateTimeValue()}
                  onChange={(event) =>
                    handleWebDeadlineChange(
                      event.target.value,
                    )
                  }
                  style={{
                    width: "100%",
                    height: 48,
                    borderRadius: 10,
                    border:
                      "1px solid #ddd",
                    padding: "0 12px",
                    fontSize: 16,
                    boxSizing:
                      "border-box",
                  }}
                />

                {deadline && (
                  <Pressable
                    style={
                      styles.removeDeadlineButton
                    }
                    onPress={
                      removeDeadline
                    }
                  >
                    <Text
                      style={
                        styles.removeDeadlineText
                      }
                    >
                      Remove deadline
                    </Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <View>
                <Pressable
                  style={
                    styles.deadlineButton
                  }
                  onPress={() =>
                    setShowDatePicker(
                      true,
                    )
                  }
                >
                  <Text
                    style={
                      styles.deadlineButtonText
                    }
                  >
                    {deadline
                      ? formatDeadline(
                          deadline.toISOString(),
                        )
                      : "Set deadline"}
                  </Text>
                </Pressable>

                {deadline && (
                  <>
                    <Pressable
                      style={
                        styles.timeButton
                      }
                      onPress={() =>
                        setShowTimePicker(
                          true,
                        )
                      }
                    >
                      <Text
                        style={
                          styles.timeButtonText
                        }
                      >
                        Change time
                      </Text>
                    </Pressable>

                    <Pressable
                      style={
                        styles.removeDeadlineButton
                      }
                      onPress={
                        removeDeadline
                      }
                    >
                      <Text
                        style={
                          styles.removeDeadlineText
                        }
                      >
                        Remove deadline
                      </Text>
                    </Pressable>
                  </>
                )}

                {showDatePicker && (
                  <DateTimePicker
                    value={
                      deadline ||
                      new Date()
                    }
                    mode="date"
                    display={
                      Platform.OS ===
                      "ios"
                        ? "spinner"
                        : "default"
                    }
                    onChange={
                      handleDateChange
                    }
                  />
                )}

                {showTimePicker && (
                  <DateTimePicker
                    value={
                      deadline ||
                      new Date()
                    }
                    mode="time"
                    display={
                      Platform.OS ===
                      "ios"
                        ? "spinner"
                        : "default"
                    }
                    onChange={
                      handleTimeChange
                    }
                  />
                )}
              </View>
            )}

            {/* Buttons */}
            <View
              style={
                styles.modalButtons
              }
            >
              <Pressable
                style={
                  styles.cancelButton
                }
                onPress={
                  closeTaskModal
                }
              >
                <Text
                  style={
                    styles.cancelButtonText
                  }
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                style={
                  styles.saveButton
                }
                onPress={saveTask}
              >
                <Text
                  style={
                    styles.saveButtonText
                  }
                >
                  {editingTask
                    ? "Save Changes"
                    : "Add Task"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    paddingTop: 60,
    paddingHorizontal: 16,
  },

  header: {
    marginBottom: 15,
  },

  heading: {
    fontSize: 32,
    fontWeight: "700",
    color: "#111",
  },

  count: {
    marginTop: 5,
    fontSize: 16,
    color: "#666",
  },

  addMainButton: {
    backgroundColor: "#111",
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginBottom: 10,
  },

  addMainButtonText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "600",
  },

//   testButton: {
//     backgroundColor: "#444",
//     borderRadius: 12,
//     paddingVertical: 13,
//     alignItems: "center",
//     marginBottom: 20,
//   },
//
//   testButtonText: {
//     color: "#fff",
//     fontSize: 16,
//     fontWeight: "600",
//   },

  list: {
    paddingBottom: 30,
    gap: 10,
  },

  taskCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  checkbox: {
    width: 27,
    height: 27,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#777",
    justifyContent: "center",
    alignItems: "center",
  },

  checkboxCompleted: {
    backgroundColor: "#111",
    borderColor: "#111",
  },

  checkmark: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  taskContent: {
    flex: 1,
  },

  taskTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#111",
  },

  completedTaskTitle: {
    textDecorationLine:
      "line-through",
    color: "#888",
  },

  deadline: {
    marginTop: 5,
    fontSize: 13,
    color: "#777",
  },

  createdAt: {
    marginTop: 3,
    fontSize: 12,
    color: "#999",
  },

  editButton: {
    paddingHorizontal: 5,
    paddingVertical: 6,
  },

  editText: {
    color: "#333",
    fontSize: 14,
    fontWeight: "600",
  },

  deleteButton: {
    paddingHorizontal: 5,
    paddingVertical: 6,
  },

  deleteText: {
    color: "#d00",
    fontSize: 14,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  emptyTitle: {
    fontSize: 22,
    fontWeight: "600",
    color: "#333",
  },

  emptyText: {
    marginTop: 8,
    fontSize: 15,
    color: "#777",
  },

  modalBackground: {
    flex: 1,
    backgroundColor:
      "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },

  modal: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 35,
  },

  modalTitle: {
    fontSize: 25,
    fontWeight: "700",
    color: "#111",
    marginBottom: 25,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#444",
    marginBottom: 8,
  },

  modalInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    marginBottom: 20,
    color: "#111",
  },

  deadlineButton: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },

  deadlineButtonText: {
    fontSize: 16,
    color: "#333",
  },

  timeButton: {
    marginTop: 10,
    paddingVertical: 10,
  },

  timeButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
  },

  removeDeadlineButton: {
    marginTop: 2,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },

  removeDeadlineText: {
    color: "#d00",
    fontSize: 13,
  },

  modalButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 30,
  },

  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },

  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },

  saveButton: {
    flex: 1,
    backgroundColor: "#111",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },

  saveButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },
});