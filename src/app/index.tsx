import DateTimePicker from "@react-native-community/datetimepicker";
import AsyncStorage from "@react-native-async-storage/async-storage";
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

/* =========================================================
   TYPES
========================================================= */

type Task = {
  id: string;
  title: string;
  description: string;
  deadline: string | null;
  completed: boolean;
  createdAt: string;
};

/* =========================================================
   CONSTANTS
========================================================= */

const STORAGE_KEY = "todo_tasks";

let pendingTasksNotificationId: string | null = null;

/* =========================================================
   NOTIFICATION HANDLER
========================================================= */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/* =========================================================
   HOME SCREEN
========================================================= */

export default function HomeScreen() {
  /*
   * Simple manual dark theme.
   *
   * Change this to true if you want dark mode.
   */
  const [isDark, setIsDark] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");

  const [showTaskModal, setShowTaskModal] =
    useState(false);

  const [editingTask, setEditingTask] =
    useState<Task | null>(null);

  const [deadline, setDeadline] =
    useState<Date | null>(null);

  const [showDatePicker, setShowDatePicker] =
    useState(false);

  const [showTimePicker, setShowTimePicker] =
    useState(false);

  /* =======================================================
     COLORS
  ======================================================= */

  const colors = {
    background: isDark ? "#0f0f0f" : "#f5f5f5",

    card: isDark ? "#1c1c1c" : "#ffffff",

    text: isDark ? "#ffffff" : "#111111",

    secondaryText: isDark
      ? "#a1a1aa"
      : "#666666",

    mutedText: isDark
      ? "#71717a"
      : "#999999",

    border: isDark
      ? "#333333"
      : "#dddddd",

    inputBackground: isDark
      ? "#181818"
      : "#ffffff",

    button: isDark
      ? "#ffffff"
      : "#111111",

    buttonText: isDark
      ? "#111111"
      : "#ffffff",

    checkboxBorder: isDark
      ? "#777777"
      : "#777777",

    checkboxCompleted: isDark
      ? "#ffffff"
      : "#111111",

    completedText: isDark
      ? "#777777"
      : "#888888",

    modalBackground: isDark
      ? "rgba(0,0,0,0.75)"
      : "rgba(0,0,0,0.45)",
  };

  /* =======================================================
     LOAD TASKS
  ======================================================= */

  useEffect(() => {
    async function loadTasks() {
      try {
        const savedTasks =
          await AsyncStorage.getItem(
            STORAGE_KEY,
          );

        if (savedTasks) {
          setTasks(JSON.parse(savedTasks));
        }
      } catch (error) {
        console.log(
          "Failed to load tasks:",
          error,
        );
      } finally {
        setTasksLoaded(true);
      }
    }

    loadTasks();
  }, []);

  /* =======================================================
     NOTIFICATION PERMISSION
  ======================================================= */

  useEffect(() => {
    async function setupNotifications() {
      try {
        const { status } =
          await Notifications.requestPermissionsAsync();

        console.log(
          "Notification permission:",
          status,
        );

        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync(
            "pending-tasks",
            {
              name: "Pending Tasks",
              importance:
                Notifications.AndroidImportance.DEFAULT,
              sound: null,
              vibrationPattern: [0, 250],
              lockscreenVisibility:
                Notifications.AndroidNotificationVisibility.PUBLIC,
            },
          );
        }
      } catch (error) {
        console.log(
          "Notification setup failed:",
          error,
        );
      }
    }

    setupNotifications();
  }, []);

  /* =======================================================
     PENDING TASKS
  ======================================================= */

  const pendingTasks = useMemo(() => {
    return tasks.filter(
      (task) => !task.completed,
    );
  }, [tasks]);

  const pendingCount =
    pendingTasks.length;

  /* =======================================================
     SORT TASKS
  ======================================================= */

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      /*
       * Pending tasks first
       */
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }

      /*
       * No deadlines at bottom
       */
      if (!a.deadline && !b.deadline) {
        return 0;
      }

      if (!a.deadline) {
        return 1;
      }

      if (!b.deadline) {
        return -1;
      }

      /*
       * Earliest deadline first
       */
      return (
        new Date(a.deadline).getTime() -
        new Date(b.deadline).getTime()
      );
    });
  }, [tasks]);

  /* =======================================================
     SAVE TASKS
  ======================================================= */

  useEffect(() => {
    if (!tasksLoaded) {
      return;
    }

    async function saveTasks() {
      try {
        await AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(tasks),
        );
      } catch (error) {
        console.log(
          "Failed to save tasks:",
          error,
        );
      }
    }

    saveTasks();
  }, [tasks, tasksLoaded]);

  /* =======================================================
     SHOW PENDING TASKS NOTIFICATION

     IMPORTANT:
     There are NO buttons/actions here.
  ======================================================= */

  async function showPendingTasksNotification(
    currentPendingTasks: Task[],
  ) {
    try {
      /*
       * Remove our previous notification.
       */
      if (pendingTasksNotificationId) {
        try {
          await Notifications.dismissNotificationAsync(
            pendingTasksNotificationId,
          );
        } catch (error) {
          /*
           * Ignore if notification
           * no longer exists.
           */
        }

        pendingTasksNotificationId =
          null;
      }

      /*
       * If there are no pending tasks,
       * don't show anything.
       */
      if (currentPendingTasks.length === 0) {
        return;
      }

      /*
       * Create simple task list.
       *
       * Example:
       *
       * Pending Tasks
       *
       * 1. Buy milk
       * 2. Complete project
       * 3. Call John
       */

      const taskTitles =
        currentPendingTasks.map(
          (task, index) =>
            `${index + 1}. ${task.title}`,
        );

      /*
       * IMPORTANT:
       *
       * There is NO:
       *
       * categoryIdentifier
       * actions
       * buttonTitle
       * TaskManager
       * interactive action
       *
       * This is ONLY a notification.
       */

      pendingTasksNotificationId =
        await Notifications.scheduleNotificationAsync(
          {
            content: {
              title:
                currentPendingTasks.length === 1
                  ? "1 Pending Task"
                  : `${currentPendingTasks.length} Pending Tasks`,

              body: taskTitles.join("\n"),

              sound: false,

              sticky: true,

              autoDismiss: false,

              data: {
                type: "pending-tasks",
              },
            },

            trigger:
              Platform.OS === "android"
                ? {
                    type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                    seconds: 1,
                    repeats: false,
                    channelId:
                      "pending-tasks",
                  }
                : null,
          },
        );

      console.log(
        "Pending task notification created:",
        pendingTasksNotificationId,
      );
    } catch (error) {
      console.log(
        "Failed to show notification:",
        error,
      );
    }
  }

  /* =======================================================
     UPDATE NOTIFICATION WHEN TASKS CHANGE
  ======================================================= */

  useEffect(() => {
    if (!tasksLoaded) {
      return;
    }

    showPendingTasksNotification(
      pendingTasks,
    );
  }, [pendingTasks, tasksLoaded]);

  /* =======================================================
     ADD TASK
  ======================================================= */

  function openAddTask() {
    setEditingTask(null);

    setTaskTitle("");

    setTaskDescription("");

    setDeadline(null);

    setShowTaskModal(true);
  }

  /* =======================================================
     EDIT TASK
  ======================================================= */

  function openEditTask(task: Task) {
    setEditingTask(task);

    setTaskTitle(task.title);

    setTaskDescription(
      task.description || "",
    );

    if (task.deadline) {
      setDeadline(
        new Date(task.deadline),
      );
    } else {
      setDeadline(null);
    }

    setShowTaskModal(true);
  }

  /* =======================================================
     SAVE TASK
  ======================================================= */

  function saveTask() {
    const title =
      taskTitle.trim();

    if (!title) {
      return;
    }

    const deadlineValue =
      deadline
        ? deadline.toISOString()
        : null;

    /*
     * EDIT
     */

    if (editingTask) {
      setTasks(
        (currentTasks) =>
          currentTasks.map(
            (task) =>
              task.id ===
              editingTask.id
                ? {
                    ...task,

                    title,

                    description:
                      taskDescription.trim(),

                    deadline:
                      deadlineValue,
                  }
                : task,
          ),
      );
    }

    /*
     * ADD
     */

    else {
      const newTask: Task = {
        id: Date.now().toString(),

        title,

        description:
          taskDescription.trim(),

        deadline:
          deadlineValue,

        completed: false,

        createdAt:
          new Date().toISOString(),
      };

      setTasks(
        (currentTasks) => [
          ...currentTasks,
          newTask,
        ],
      );
    }

    closeTaskModal();
  }

  /* =======================================================
     DELETE TASK
  ======================================================= */

  function deleteTask(id: string) {
    setTasks(
      (currentTasks) =>
        currentTasks.filter(
          (task) =>
            task.id !== id,
        ),
    );
  }

  /* =======================================================
     COMPLETE TASK

     When this is pressed:

     1. Task becomes completed
     2. Pending list changes
     3. Notification updates
     4. Completed task disappears
        from notification
  ======================================================= */

  function toggleTask(id: string) {
    setTasks(
      (currentTasks) =>
        currentTasks.map(
          (task) =>
            task.id === id
              ? {
                  ...task,

                  completed:
                    !task.completed,
                }
              : task,
        ),
    );
  }

  /* =======================================================
     CLOSE MODAL
  ======================================================= */

  function closeTaskModal() {
    setShowTaskModal(false);

    setEditingTask(null);

    setTaskTitle("");

    setTaskDescription("");

    setDeadline(null);

    setShowDatePicker(false);

    setShowTimePicker(false);
  }

  /* =======================================================
     DATE PICKER
  ======================================================= */

  function handleDateChange(
    event: any,
    selectedDate?: Date,
  ) {
    setShowDatePicker(false);

    if (!selectedDate) {
      return;
    }

    const newDate =
      deadline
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

  /* =======================================================
     TIME PICKER
  ======================================================= */

  function handleTimeChange(
    event: any,
    selectedTime?: Date,
  ) {
    setShowTimePicker(false);

    if (!selectedTime) {
      return;
    }

    const newDate =
      deadline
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

  /* =======================================================
     WEB DEADLINE
  ======================================================= */

  function handleWebDeadlineChange(
    value: string,
  ) {
    if (!value) {
      setDeadline(null);
      return;
    }

    const selectedDate =
      new Date(value);

    if (
      !isNaN(
        selectedDate.getTime(),
      )
    ) {
      setDeadline(selectedDate);
    }
  }

  /* =======================================================
     REMOVE DEADLINE
  ======================================================= */

  function removeDeadline() {
    setDeadline(null);
  }

  /* =======================================================
     FORMAT DEADLINE
  ======================================================= */

  function formatDeadline(
    deadlineString: string | null,
  ) {
    if (!deadlineString) {
      return "No deadline";
    }

    const date =
      new Date(deadlineString);

    return date.toLocaleString(
      [],
      {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      },
    );
  }

  /* =======================================================
     FORMAT CREATED DATE
  ======================================================= */

  function formatCreatedAt(
    createdAt: string,
  ) {
    return new Date(
      createdAt,
    ).toLocaleString(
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

  /* =======================================================
     WEB DATETIME VALUE
  ======================================================= */

  function getWebDateTimeValue() {
    if (!deadline) {
      return "";
    }

    const year =
      deadline.getFullYear();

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

  /* =======================================================
     RENDER TASK
  ======================================================= */

  function renderTask({
    item,
  }: {
    item: Task;
  }) {
    return (
      <View
        style={[
          styles.taskCard,
          {
            backgroundColor:
              colors.card,
          },
        ]}
      >
        {/* CHECKBOX */}

        <Pressable
          style={[
            styles.checkbox,
            {
              borderColor:
                colors.checkboxBorder,
            },

            item.completed && {
              backgroundColor:
                colors.checkboxCompleted,

              borderColor:
                colors.checkboxCompleted,
            },
          ]}
          onPress={() =>
            toggleTask(item.id)
          }
        >
          {item.completed && (
            <Text
              style={[
                styles.checkmark,
                {
                  color: isDark
                    ? "#111"
                    : "#fff",
                },
              ]}
            >
              ✓
            </Text>
          )}
        </Pressable>

        {/* TASK CONTENT */}

        <Pressable
          style={
            styles.taskContent
          }
          onPress={() =>
            openEditTask(item)
          }
        >
          <Text
            style={[
              styles.taskTitle,
              {
                color:
                  colors.text,
              },

              item.completed && {
                color:
                  colors.completedText,

                textDecorationLine:
                  "line-through",
              },
            ]}
          >
            {item.title}
          </Text>

          {item.description ? (
            <Text
              style={[
                styles.taskDescription,
                {
                  color:
                    colors.secondaryText,
                },
              ]}
            >
              {item.description}
            </Text>
          ) : null}

          <Text
            style={[
              styles.deadline,
              {
                color:
                  colors.secondaryText,
              },
            ]}
          >
            {formatDeadline(
              item.deadline,
            )}
          </Text>

          <Text
            style={[
              styles.createdAt,
              {
                color:
                  colors.mutedText,
              },
            ]}
          >
            Created{" "}
            {formatCreatedAt(
              item.createdAt,
            )}
          </Text>
        </Pressable>

        {/* EDIT */}

        <Pressable
          style={
            styles.editButton
          }
          onPress={() =>
            openEditTask(item)
          }
        >
          <Text
            style={[
              styles.editText,
              {
                color:
                  colors.secondaryText,
              },
            ]}
          >
            Edit
          </Text>
        </Pressable>

        {/* DELETE */}

        <Pressable
          style={
            styles.deleteButton
          }
          onPress={() =>
            deleteTask(item.id)
          }
        >
          <Text
            style={
              styles.deleteText
            }
          >
            Delete
          </Text>
        </Pressable>
      </View>
    );
  }

  /* =======================================================
     UI
  ======================================================= */

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor:
            colors.background,
        },
      ]}
    >
      {/* HEADER */}

      <View
        style={styles.header}
      >
        <View>
          <Text
            style={[
              styles.heading,
              {
                color:
                  colors.text,
              },
            ]}
          >
            My Tasks
          </Text>

          <Text
            style={[
              styles.count,
              {
                color:
                  colors.secondaryText,
              },
            ]}
          >
            {pendingCount} pending
          </Text>
        </View>

        {/* DARK MODE */}

        <Pressable
          style={[
            styles.themeButton,
            {
              backgroundColor:
                colors.card,

              borderColor:
                colors.border,
            },
          ]}
          onPress={() =>
            setIsDark(
              (current) =>
                !current,
            )
          }
        >
          <Text
            style={{
              color:
                colors.text,
              fontSize: 18,
            }}
          >
            {isDark ? "☀" : "☾"}
          </Text>
        </Pressable>
      </View>

      {/* ADD TASK */}

      <Pressable
        style={[
          styles.addMainButton,
          {
            backgroundColor:
              colors.button,
          },
        ]}
        onPress={openAddTask}
      >
        <Text
          style={[
            styles.addMainButtonText,
            {
              color:
                colors.buttonText,
            },
          ]}
        >
          + Add Task
        </Text>
      </Pressable>

      {/* TASK LIST */}

      {tasks.length === 0 ? (
        <View
          style={
            styles.emptyContainer
          }
        >
          <Text
            style={[
              styles.emptyTitle,
              {
                color:
                  colors.text,
              },
            ]}
          >
            No tasks yet
          </Text>

          <Text
            style={[
              styles.emptyText,
              {
                color:
                  colors.secondaryText,
              },
            ]}
          >
            Add your first task
            above.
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

      {/* =====================================================
         ADD / EDIT MODAL
      ====================================================== */}

      <Modal
        visible={
          showTaskModal
        }
        animationType="slide"
        transparent
        onRequestClose={
          closeTaskModal
        }
      >
        <View
          style={[
            styles.modalBackground,
            {
              backgroundColor:
                colors.modalBackground,
            },
          ]}
        >
          <View
            style={[
              styles.modal,
              {
                backgroundColor:
                  colors.card,
              },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                {
                  color:
                    colors.text,
                },
              ]}
            >
              {editingTask
                ? "Edit Task"
                : "Add Task"}
            </Text>

            {/* TASK */}

            <Text
              style={[
                styles.label,
                {
                  color:
                    colors.secondaryText,
                },
              ]}
            >
              Task
            </Text>

            <TextInput
              style={[
                styles.modalInput,
                {
                  color:
                    colors.text,

                  borderColor:
                    colors.border,

                  backgroundColor:
                    colors.inputBackground,
                },
              ]}
              placeholder="What do you need to do?"
              placeholderTextColor="#888"
              value={taskTitle}
              onChangeText={
                setTaskTitle
              }
              autoFocus
            />

            {/* DESCRIPTION */}

            <Text
              style={[
                styles.label,
                {
                  color:
                    colors.secondaryText,
                },
              ]}
            >
              Note / Description
            </Text>

            <TextInput
              style={[
                styles.descriptionInput,
                {
                  color:
                    colors.text,

                  borderColor:
                    colors.border,

                  backgroundColor:
                    colors.inputBackground,
                },
              ]}
              placeholder="Add a small note..."
              placeholderTextColor="#888"
              value={
                taskDescription
              }
              onChangeText={
                setTaskDescription
              }
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            {/* DEADLINE */}

            <Text
              style={[
                styles.label,
                {
                  color:
                    colors.secondaryText,
                },
              ]}
            >
              Deadline
            </Text>

            {Platform.OS ===
            "web" ? (
              <View>
                <input
                  type="datetime-local"
                  value={getWebDateTimeValue()}
                  onChange={(
                    event,
                  ) =>
                    handleWebDeadlineChange(
                      event
                        .target
                        .value,
                    )
                  }
                  style={{
                    width:
                      "100%",
                    height: 48,
                    borderRadius: 10,
                    border:
                      "1px solid #ddd",
                    padding:
                      "0 12px",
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
                {/* DATE */}

                <Pressable
                  style={[
                    styles.deadlineButton,
                    {
                      borderColor:
                        colors.border,
                      backgroundColor:
                        colors.inputBackground,
                    },
                  ]}
                  onPress={() =>
                    setShowDatePicker(
                      true,
                    )
                  }
                >
                  <Text
                    style={[
                      styles.deadlineButtonText,
                      {
                        color:
                          colors.text,
                      },
                    ]}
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
                    {/* TIME */}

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
                        style={[
                          styles.timeButtonText,
                          {
                            color:
                              colors.text,
                          },
                        ]}
                      >
                        Change time
                      </Text>
                    </Pressable>

                    {/* REMOVE */}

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

                {/* DATE PICKER */}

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

                {/* TIME PICKER */}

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

            {/* MODAL BUTTONS */}

            <View
              style={
                styles.modalButtons
              }
            >
              {/* CANCEL */}

              <Pressable
                style={[
                  styles.cancelButton,
                  {
                    borderColor:
                      colors.border,
                  },
                ]}
                onPress={
                  closeTaskModal
                }
              >
                <Text
                  style={[
                    styles.cancelButtonText,
                    {
                      color:
                        colors.text,
                    },
                  ]}
                >
                  Cancel
                </Text>
              </Pressable>

              {/* SAVE */}

              <Pressable
                style={[
                  styles.saveButton,
                  {
                    backgroundColor:
                      colors.button,
                  },
                ]}
                onPress={
                  saveTask
                }
              >
                <Text
                  style={[
                    styles.saveButtonText,
                    {
                      color:
                        colors.buttonText,
                    },
                  ]}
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

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: {
    flex: 1,

    paddingTop: 60,

    paddingHorizontal: 16,
  },

  header: {
    marginBottom: 15,

    flexDirection: "row",

    alignItems: "center",

    justifyContent:
      "space-between",
  },

  heading: {
    fontSize: 32,

    fontWeight: "700",
  },

  count: {
    marginTop: 5,

    fontSize: 16,
  },

  themeButton: {
    width: 45,

    height: 45,

    borderRadius: 23,

    borderWidth: 1,

    justifyContent:
      "center",

    alignItems:
      "center",
  },

  addMainButton: {
    borderRadius: 12,

    paddingVertical: 15,

    alignItems: "center",

    marginBottom: 10,
  },

  addMainButtonText: {
    fontSize: 17,

    fontWeight: "600",
  },

  list: {
    paddingBottom: 30,

    gap: 10,
  },

  taskCard: {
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

    justifyContent:
      "center",

    alignItems:
      "center",
  },

  checkmark: {
    fontSize: 16,

    fontWeight: "700",
  },

  taskContent: {
    flex: 1,
  },

  taskTitle: {
    fontSize: 17,

    fontWeight: "600",
  },

  taskDescription: {
    marginTop: 5,

    fontSize: 14,

    lineHeight: 19,
  },

  deadline: {
    marginTop: 5,

    fontSize: 13,
  },

  createdAt: {
    marginTop: 3,

    fontSize: 12,
  },

  editButton: {
    paddingHorizontal: 5,

    paddingVertical: 6,
  },

  editText: {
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

    justifyContent:
      "center",

    alignItems:
      "center",
  },

  emptyTitle: {
    fontSize: 22,

    fontWeight: "600",
  },

  emptyText: {
    marginTop: 8,

    fontSize: 15,
  },

  modalBackground: {
    flex: 1,

    justifyContent:
      "flex-end",
  },

  modal: {
    borderTopLeftRadius: 24,

    borderTopRightRadius: 24,

    padding: 24,

    paddingBottom: 35,
  },

  modalTitle: {
    fontSize: 25,

    fontWeight: "700",

    marginBottom: 25,
  },

  label: {
    fontSize: 14,

    fontWeight: "600",

    marginBottom: 8,
  },

  modalInput: {
    borderWidth: 1,

    borderRadius: 10,

    paddingHorizontal: 14,

    paddingVertical: 13,

    fontSize: 16,

    marginBottom: 20,
  },

  descriptionInput: {
    borderWidth: 1,

    borderRadius: 10,

    paddingHorizontal: 14,

    paddingVertical: 13,

    fontSize: 15,

    marginBottom: 20,

    minHeight: 80,
  },

  deadlineButton: {
    borderWidth: 1,

    borderRadius: 10,

    paddingVertical: 14,

    paddingHorizontal: 14,
  },

  deadlineButtonText: {
    fontSize: 16,
  },

  timeButton: {
    marginTop: 10,

    paddingVertical: 10,
  },

  timeButtonText: {
    fontSize: 15,

    fontWeight: "600",
  },

  removeDeadlineButton: {
    marginTop: 2,

    paddingVertical: 2,

    alignSelf:
      "flex-start",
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

    borderRadius: 10,

    paddingVertical: 14,

    alignItems: "center",
  },

  cancelButtonText: {
    fontSize: 16,

    fontWeight: "600",
  },

  saveButton: {
    flex: 1,

    borderRadius: 10,

    paddingVertical: 14,

    alignItems: "center",
  },

  saveButtonText: {
    fontSize: 16,

    fontWeight: "600",
  },
});