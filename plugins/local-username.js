/**
 * Local Username — Distra / Enmity-compatible plugin
 * Changes how your own username is displayed locally in supported UI surfaces.
 * It does not change your Discord account or what other people see.
 */

(() => {
  "use strict";

  const PLUGIN_NAME = "Local Username";
  const React = globalThis.enmity?.modules?.common?.React;
  const RN = globalThis.enmity?.modules?.common?.ReactNative;
  const Users = globalThis.enmity?.modules?.common?.Users;
  const patcher = globalThis.enmity?.patcher;
  const settings = globalThis.enmity?.settings;

  const getOverride = () => {
    try {
      return String(settings?.get(PLUGIN_NAME, "username", "") ?? "").trim();
    } catch {
      return "";
    }
  };

  const currentUserId = () => {
    try {
      const user = Users?.getCurrentUser?.();
      return user?.id == null ? null : String(user.id);
    } catch {
      return null;
    }
  };

  const applyOverride = (user, isCurrentUserResult = false) => {
    if (!user) return user;
    const activeId = currentUserId();
    if (!isCurrentUserResult && (!activeId || String(user.id) !== activeId)) return user;

    const username = getOverride();
    if (!username) return user;

    // Copy the returned user object; do not mutate Discord's cached store.
    return {
      ...user,
      username,
      globalName: username,
      global_name: username,
      displayName: username
    };
  };

  const SettingsPanel = ({ settings: panelSettings }) => {
    if (!React || !RN) return null;

    const [value, setValue] = React.useState("");
    const [status, setStatus] = React.useState("");
    const [pressed, setPressed] = React.useState(false);

    React.useEffect(() => {
      try {
        setValue(String(panelSettings?.get?.("username", "") ?? ""));
      } catch {
        setValue("");
      }
    }, []);

    const save = () => {
      const next = String(value ?? "").trim().slice(0, 32);
      try {
        if (!panelSettings || typeof panelSettings.set !== "function") {
          setStatus("Settings storage unavailable");
          return;
        }
        panelSettings.set("username", next);
        setValue(next);
        setStatus("Saved");
      } catch (error) {
        console.warn("[Local Username] Save failed:", error);
        setStatus("Save failed");
      }
    };

    const h = React.createElement;
    const Text = RN.Text;
    const View = RN.View;
    const TextInput = RN.TextInput;
    const Pressable = RN.Pressable;

    return h(
      View,
      { style: { padding: 16, gap: 12 } },
      h(Text, { style: { color: "#ffffff", fontSize: 18, fontWeight: "700" } }, "Local Username"),
      h(Text, { style: { color: "#b9bbbe", fontSize: 13 } },
        "Set a display name that only changes on this device. It does not rename your Discord account."
      ),
      h(TextInput, {
        value,
        onChangeText: (text) => {
          setValue(text);
          setStatus("");
        },
        placeholder: "Enter a local username",
        placeholderTextColor: "#777777",
        maxLength: 32,
        autoCapitalize: "none",
        style: {
          color: "#ffffff",
          backgroundColor: "#2b2d31",
          borderRadius: 8,
          paddingHorizontal: 12,
          paddingVertical: 11
        }
      }),
      h(
        Pressable,
        {
          onPressIn: () => setPressed(true),
          onPressOut: () => setPressed(false),
          onPress: save,
          style: {
            backgroundColor: pressed ? "#404fc4" : "#5865f2",
            opacity: pressed ? 0.75 : 1,
            paddingVertical: 11,
            paddingHorizontal: 14,
            borderRadius: 8,
            alignItems: "center"
          }
        },
        h(Text, { style: { color: "#ffffff", fontWeight: "600" } }, "Save")
      ),
      h(Text, { style: { color: status === "Saved" ? "#57f287" : "#faa61a", fontSize: 12 } }, status),
      h(Text, { style: { color: "#949ba4", fontSize: 12 } },
        "Leave the field empty and save to turn the override off."
      )
    );
  };

  const plugin = {
    name: PLUGIN_NAME,
    description: "Set a local-only display name for your own Discord profile.",
    version: "1.1.0",
    authors: [{ name: "MobilePluginPorts" }],

    onStart() {
      if (!patcher || !Users) {
        console.warn("[Local Username] Distra user modules or patcher are unavailable.");
        return;
      }

      // Distra starts plugins before Discord's first UI render. Do not snapshot the
      // current user here: the store may not have hydrated yet.
      if (typeof Users.getCurrentUser === "function") {
        patcher.after(PLUGIN_NAME, Users, "getCurrentUser", (_self, _args, result) =>
          applyOverride(result, true)
        );
      } else {
        console.warn("[Local Username] UserStore.getCurrentUser is unavailable.");
      }

      // UserStore.getUser is used by many profile and message surfaces. Resolve the
      // current account on every call so startup timing cannot leave the plugin inert.
      if (typeof Users.getUser === "function") {
        patcher.after(PLUGIN_NAME, Users, "getUser", (_self, _args, result) =>
          applyOverride(result, false)
        );
      }

      if (typeof Users.getUserById === "function") {
        patcher.after(PLUGIN_NAME, Users, "getUserById", (_self, _args, result) =>
          applyOverride(result, false)
        );
      }

      console.log("[Local Username] Started; waiting for current-user lookups.");
    },

    onStop() {
      try {
        patcher?.unpatchAll?.(PLUGIN_NAME);
      } catch {}
    },

    getSettingsPanel: SettingsPanel
  };

  globalThis.enmity?.plugins?.registerPlugin?.(plugin);
})();
