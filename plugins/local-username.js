/**
 * Local Username — local-only alias for the signed-in user in Distra.
 * Patches only known user/nickname lookup methods and always falls back
 * to the original value if a lookup is uncertain.
 */
(() => {
  "use strict";

  const NAME = "Local Username";
  const MAX_LENGTH = 32;
  const enmity = globalThis.enmity;
  const common = enmity?.modules?.common;
  const React = common?.React;
  const RN = common?.ReactNative;
  const patcher = enmity?.patcher;
  let started = false;
  let selfId = null;

  const cleanName = value => typeof value === "string" ? value.trim().slice(0, MAX_LENGTH) : "";

  function readName() {
    try {
      return cleanName(enmity?.settings?.get?.(NAME, "username", ""));
    } catch (error) {
      console.warn("[Local Username] settings read failed", error);
      return "";
    }
  }

  function aliasUser(user) {
    const name = readName();
    if (!name || !user || typeof user !== "object" || user.id !== selfId) return user;
    return { ...user, username: name, globalName: name, global_name: name };
  }

  function addAfter(module, method, callback) {
    if (!module || typeof module[method] !== "function" || typeof patcher?.after !== "function") return false;
    try {
      patcher.after(NAME, module, method, callback);
      return true;
    } catch (error) {
      console.warn("[Local Username] Could not patch " + method, error);
      return false;
    }
  }

  function SettingsPanel(props) {
    if (!React?.createElement || !RN?.View || !RN?.Text || !RN?.TextInput) return null;
    const h = React.createElement;
    const [value, setValue] = React.useState("");
    const [status, setStatus] = React.useState("");

    React.useEffect(() => {
      try { setValue(cleanName(props?.settings?.get?.("username", ""))); }
      catch (_) { setValue(""); }
    }, []);

    const save = () => {
      const next = cleanName(value);
      try {
        if (typeof props?.settings?.set !== "function") {
          setStatus("Settings storage unavailable");
          return;
        }
        props.settings.set("username", next);
        setValue(next);
        setStatus("Saved. Reload Discord to refresh visible names.");
      } catch (error) {
        console.warn("[Local Username] save failed", error);
        setStatus("Save failed");
      }
    };

    const Button = RN.Pressable || RN.TouchableOpacity;
    return h(RN.View, { style: { padding: 16 } },
      h(RN.Text, { style: { color: "#fff", fontSize: 18, fontWeight: "700", marginBottom: 8 } }, "Local Username"),
      h(RN.Text, { style: { color: "#b9bbbe", marginBottom: 12 } },
        "Changes how your own name appears on this device. It does not change your Discord account name."
      ),
      h(RN.TextInput, {
        value,
        onChangeText: text => { setValue(text); setStatus(""); },
        placeholder: "Enter a local username",
        placeholderTextColor: "#888",
        maxLength: MAX_LENGTH,
        autoCapitalize: "none",
        style: { color: "#fff", backgroundColor: "#2b2d31", borderRadius: 8, padding: 12, marginBottom: 12 }
      }),
      Button ? h(Button, {
        onPress: save,
        style: { backgroundColor: "#5865f2", padding: 12, borderRadius: 8, alignItems: "center" }
      }, h(RN.Text, { style: { color: "#fff", fontWeight: "600" } }, "Save")) :
        h(RN.Text, { style: { color: "#faa61a" } }, "Save control unavailable"),
      h(RN.Text, { style: { color: status.startsWith("Saved") ? "#57f287" : "#faa61a", marginTop: 8 } }, status)
    );
  }

  const plugin = {
    name: NAME,
    description: "Shows a local alias for your own name in supported Distra user and nickname views.",
    version: "1.6.0",
    authors: [{ name: "MobilePluginPorts" }],

    onStart() {
      if (started) return;
      started = true;
      try {
        // Read the current ID once, before installing any patches. Patch callbacks
        // never call getCurrentUser, avoiding recursive store lookups.
        selfId = common?.Users?.getCurrentUser?.()?.id ?? null;
        if (typeof selfId !== "string" || !selfId) {
          console.warn("[Local Username] Current user is not ready; no patches installed.");
          return;
        }

        const users = common?.Users;
        addAfter(users, "getCurrentUser", (_self, _args, result) => aliasUser(result));
        addAfter(users, "getUser", (_self, args, result) =>
          Array.isArray(args) && args[0] === selfId ? aliasUser(result) : result
        );
        addAfter(users, "getUserById", (_self, args, result) =>
          Array.isArray(args) && args[0] === selfId ? aliasUser(result) : result
        );

        const guildMembers = enmity?.modules?.getByProps?.("getNick", "getMember");
        addAfter(guildMembers, "getNick", (_self, args, result) =>
          Array.isArray(args) && args[1] === selfId ? (readName() || result) : result
        );
        addAfter(guildMembers, "getMember", (_self, args, result) => {
          if (!Array.isArray(args) || args[1] !== selfId || !result || typeof result !== "object") return result;
          const name = readName();
          return name ? { ...result, nick: name } : result;
        });

        const relationships = enmity?.modules?.getByProps?.("getNickname");
        addAfter(relationships, "getNickname", (_self, args, result) =>
          Array.isArray(args) && args[0] === selfId ? (readName() || result) : result
        );

        console.log("[Local Username] Local alias hooks installed for current user.");
      } catch (error) {
        console.warn("[Local Username] Startup setup failed; removing hooks.", error);
        try { patcher?.unpatchAll?.(NAME); } catch (_) {}
      }
    },

    onStop() {
      started = false;
      selfId = null;
      try { patcher?.unpatchAll?.(NAME); } catch (error) {
        console.warn("[Local Username] Unpatch failed", error);
      }
    },

    getSettingsPanel: SettingsPanel
  };

  try {
    if (typeof enmity?.plugins?.registerPlugin !== "function") {
      console.warn("[Local Username] Distra Enmity bridge unavailable.");
      return;
    }
    enmity.plugins.registerPlugin(plugin);
  } catch (error) {
    console.warn("[Local Username] Registration failed.", error);
  }
})();
