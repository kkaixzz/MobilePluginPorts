/**
 * Local Username — Distra / Enmity-compatible plugin
 * Changes the current account's displayed name on this device only.
 * It does not change the Discord account or what other people see.
 */
(() => {
  "use strict";

  const NAME = "Local Username";
  const common = globalThis.enmity?.modules?.common;
  const React = common?.React;
  const RN = common?.ReactNative;
  const Users = common?.Users;
  const patcher = globalThis.enmity?.patcher;
  const storage = globalThis.enmity?.settings;

  let ownId = null;

  function getName() {
    try {
      return String(storage?.get?.(NAME, "username", "") ?? "").trim().slice(0, 32);
    } catch (_) {
      return "";
    }
  }

  function replaceUser(user) {
    const name = getName();
    if (!user || !name) return user;
    return {
      ...user,
      username: name,
      globalName: name,
      global_name: name,
      displayName: name
    };
  }

  function isOwnUser(user) {
    return !!user && ownId != null && String(user.id) === ownId;
  }

  function SettingsPanel(props) {
    if (!React || !RN?.View || !RN?.Text || !RN?.TextInput) return null;

    const h = React.createElement;
    const [value, setValue] = React.useState("");
    const [status, setStatus] = React.useState("");

    React.useEffect(() => {
      try {
        setValue(String(props?.settings?.get?.("username", "") ?? ""));
      } catch (_) {
        setValue("");
      }
    }, []);

    const save = () => {
      const next = String(value ?? "").trim().slice(0, 32);
      try {
        const store = props?.settings;
        if (!store || typeof store.set !== "function") {
          setStatus("Settings storage unavailable");
          return;
        }
        store.set("username", next);
        setValue(next);
        setStatus("Saved — reload Discord to apply");
      } catch (error) {
        console.warn("[Local Username] Could not save setting", error);
        setStatus("Save failed");
      }
    };

    const Button = RN.Pressable || RN.TouchableOpacity;
    return h(RN.View, { style: { padding: 16 } },
      h(RN.Text, { style: { color: "#fff", fontSize: 18, fontWeight: "700", marginBottom: 8 } }, "Local Username"),
      h(RN.Text, { style: { color: "#b9bbbe", marginBottom: 12 } },
        "Only changes how your name appears on this device. It does not rename your Discord account."
      ),
      h(RN.TextInput, {
        value,
        onChangeText: text => { setValue(text); setStatus(""); },
        placeholder: "Enter a local username",
        placeholderTextColor: "#888",
        maxLength: 32,
        style: { color: "#fff", backgroundColor: "#2b2d31", borderRadius: 8, padding: 12, marginBottom: 12 }
      }),
      Button ? h(Button, {
        onPress: save,
        style: { backgroundColor: "#5865f2", padding: 12, borderRadius: 8, alignItems: "center" }
      }, h(RN.Text, { style: { color: "#fff", fontWeight: "600" } }, "Save")) :
        h(RN.Text, { style: { color: "#faa61a" } }, "Save button unavailable in this client"),
      h(RN.Text, { style: { color: status.startsWith("Saved") ? "#57f287" : "#faa61a", marginTop: 8 } }, status),
      h(RN.Text, { style: { color: "#949ba4", fontSize: 12, marginTop: 8 } },
        "Leave the field empty and save to turn the override off."
      )
    );
  }

  const plugin = {
    name: NAME,
    description: "Set a local-only display name for your own Discord profile.",
    version: "1.2.0",
    authors: [{ name: "MobilePluginPorts" }],

    onStart() {
      try {
        if (!Users || !patcher || typeof patcher.after !== "function") {
          console.warn("[Local Username] Required Distra APIs are unavailable; plugin skipped.");
          return;
        }

        // Important: do not call getCurrentUser from inside its own after-hook.
        // Cache the current user's ID from the result to avoid recursive lookups.
        if (typeof Users.getCurrentUser === "function") {
          patcher.after(NAME, Users, "getCurrentUser", (_self, _args, user) => {
            if (user?.id != null) ownId = String(user.id);
            return replaceUser(user);
          });
        }

        if (typeof Users.getUser === "function") {
          patcher.after(NAME, Users, "getUser", (_self, _args, user) =>
            isOwnUser(user) ? replaceUser(user) : user
          );
        }

        if (typeof Users.getUserById === "function") {
          patcher.after(NAME, Users, "getUserById", (_self, _args, user) =>
            isOwnUser(user) ? replaceUser(user) : user
          );
        }

        console.log("[Local Username] Started safely.");
      } catch (error) {
        console.warn("[Local Username] Startup failed safely; disabling its patches.", error);
        try { patcher?.unpatchAll?.(NAME); } catch (_) {}
      }
    },

    onStop() {
      try { patcher?.unpatchAll?.(NAME); } catch (_) {}
      ownId = null;
    },

    getSettingsPanel: SettingsPanel
  };

  try {
    globalThis.enmity?.plugins?.registerPlugin?.(plugin);
  } catch (error) {
    console.warn("[Local Username] Registration failed", error);
  }
})();
