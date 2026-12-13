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

  let currentUserId = null;

  const getOverride = () => {
    try {
      return String(settings?.get(PLUGIN_NAME, "username", "") ?? "").trim();
    } catch {
      return "";
    }
  };

  const applyOverride = (user) => {
    if (!user || !currentUserId || String(user.id) !== String(currentUserId)) {
      return user;
    }

    const username = getOverride();
    if (!username) return user;

    // Return a copy. Never mutate Discord's cached user object.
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

    const [value, setValue] = React.useState(() => {
      try {
        return String(panelSettings?.get?.("username", "") ?? "");
      } catch {
        return "";
      }
    });
    const [status, setStatus] = React.useState("");
    
    const save = () => {
      const next = String(value ?? "").trim().slice(0, 32);
      try {
        if (typeof panelSettings?.set === "function") {
          panelSettings.set("username", next);
        } else {
          setStatus("Could not save: settings storage unavailable");
          return;
        }
        setValue(next);
        setStatus("Saved");
      } catch (error) {
        console.warn("[Local Username] Save failed:", error);
        setStatus("Save failed — check Distra logs");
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
          onPress: save,
          accessibilityRole: "button",
          accessibilityLabel: "Save local username",
          style: ({ pressed }) => ({
            backgroundColor: pressed ? "#404fc4" : "#5865f2",
            opacity: pressed ? 0.72 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
            paddingVertical: 12,
            paddingHorizontal: 14,
            borderRadius: 8,
            alignItems: "center"
          })
        },
        h(Text, { style: { color: "#ffffff", fontWeight: "700" } }, "Save")
      ),
      h(Text, {
        accessibilityLiveRegion: "polite",
        style: {
          color: status === "Saved" ? "#57f287" : "#faa61a",
          fontSize: 12,
          minHeight: 16
        }
      }, status),
      h(Text, { style: { color: "#949ba4", fontSize: 12 } },
        "Leave the field empty and save to turn the override off."
      )
    );
  };

  const plugin = {
    name: PLUGIN_NAME,
    description: "Set a local-only display name for your own Discord profile.",
    version: "1.0.0",
    authors: [{ name: "MobilePluginPorts" }],

    onStart() {
      if (!patcher || !Users) {
        console.warn("[Local Username] Distra user modules or patcher are unavailable.");
        return;
      }

      try {
        const current = Users.getCurrentUser?.();
        currentUserId = current?.id ? String(current.id) : null;
      } catch {
        currentUserId = null;
      }

      if (!currentUserId) {
        console.warn("[Local Username] Could not identify the current user.");
        return;
      }

      patcher.after(PLUGIN_NAME, Users, "getCurrentUser", (_self, _args, result) =>
        applyOverride(result)
      );

      if (typeof Users.getUser === "function") {
        patcher.after(PLUGIN_NAME, Users, "getUser", (_self, args, result) =>
          applyOverride(result)
        );
      }
    },

    onStop() {
      try {
        patcher?.unpatchAll?.(PLUGIN_NAME);
      } catch {}
      currentUserId = null;
    },

    getSettingsPanel: SettingsPanel
  };

  globalThis.enmity?.plugins?.registerPlugin?.(plugin);
})();
