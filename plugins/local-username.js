/**
 * Local Username — conservative Distra / Enmity build.
 *
 * Safety choices:
 * - Never clones or proxies Discord user objects.
 * - Never patches UserStore.getCurrentUser or UserStore.getUser.
 * - Overrides only GuildMemberStore.getNick, and only for the signed-in user.
 * - Every patch callback returns the original result on uncertainty or error.
 * - If startup setup fails, unpatches and clears the saved override.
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
  let retryTimer = null;

  function cleanName(value) {
    if (typeof value !== "string") return "";
    return value.trim().slice(0, MAX_LENGTH);
  }

  function readSavedName() {
    try {
      const raw = enmity?.settings?.get?.(NAME, "username", "");
      const cleaned = cleanName(raw);
      if (raw !== cleaned) {
        try { enmity?.settings?.set?.(NAME, "username", cleaned); } catch (_) {}
      }
      return cleaned;
    } catch (error) {
      console.warn("[Local Username] Could not read saved name", error);
      return "";
    }
  }

  function clearSavedName() {
    try {
      enmity?.settings?.set?.(NAME, "username", "");
    } catch (error) {
      console.warn("[Local Username] Could not clear saved name", error);
    }
  }

  function SettingsPanel(props) {
    if (!React?.createElement || !RN?.View || !RN?.Text || !RN?.TextInput) return null;

    const h = React.createElement;
    const [value, setValue] = React.useState("");
    const [status, setStatus] = React.useState("");

    React.useEffect(() => {
      try {
        const stored = props?.settings?.get?.("username", "");
        setValue(cleanName(stored));
      } catch (error) {
        console.warn("[Local Username] Settings panel read failed", error);
        setValue("");
      }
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
        setStatus("Saved. The new name should apply immediately; no reload needed.");
      } catch (error) {
        console.warn("[Local Username] Save failed", error);
        setStatus("Save failed");
      }
    };

    const Button = RN.Pressable || RN.TouchableOpacity;
    return h(RN.View, { style: { padding: 16 } },
      h(RN.Text, { style: { color: "#fff", fontSize: 18, fontWeight: "700", marginBottom: 8 } }, "Local Username"),
      h(RN.Text, { style: { color: "#b9bbbe", marginBottom: 12 } },
        "Changes your own nickname in supported server views on this device. Updates apply immediately and do not change your Discord account name."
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
        h(RN.Text, { style: { color: "#faa61a" } }, "Save control unavailable in this client"),
      h(RN.Text, { style: { color: status.startsWith("Saved") ? "#57f287" : "#faa61a", marginTop: 8 } }, status)
    );
  }

  const plugin = {
    name: NAME,
    description: "Safely overrides your own server nickname locally without replacing Discord user objects.",
    version: "1.4.0",
    authors: [{ name: "MobilePluginPorts" }],

    onStart() {
      if (started) return;
      started = true;

      let attempts = 0;
      const tryInstall = () => {
        if (!started) return;
        try {
          // Install the hook even when the setting is currently empty. This lets a
          // name saved later from the settings panel take effect without a reload.
          const Users = common?.Users;
          const currentUser = Users?.getCurrentUser?.();
          const currentUserId = typeof currentUser?.id === "string" ? currentUser.id : "";
          if (!currentUserId) {
            attempts += 1;
            if (attempts <= 10) {
              retryTimer = setTimeout(tryInstall, 500);
              return;
            }
            console.warn("[Local Username] User store did not hydrate; leaving saved name inactive.");
            return;
          }

          const guildMembers = enmity?.modules?.getByProps?.("getNick", "getMember");
          if (!guildMembers || typeof guildMembers.getNick !== "function" || typeof patcher?.after !== "function") {
            throw new Error("GuildMemberStore.getNick or patcher.after unavailable");
          }

          patcher.after(NAME, guildMembers, "getNick", (_self, args, result) => {
            try {
              if (!Array.isArray(args) || args.length < 2) return result;
              const userId = args[1];
              if (typeof userId !== "string" || userId !== currentUserId) return result;
              if (typeof result !== "string" && result !== undefined && result !== null) return result;
              // Read the setting on every lookup so saves and edits apply live.
              const override = readSavedName();
              return override || result;
            } catch (error) {
              console.warn("[Local Username] getNick callback failed; keeping original value", error);
              return result;
            }
          });

          console.log("[Local Username] Safe nickname override installed.");
        } catch (error) {
          console.warn("[Local Username] Startup failed; disabling override for safety.", error);
          try { patcher?.unpatchAll?.(NAME); } catch (_) {}
          clearSavedName();
        }
      };

      tryInstall();
    },

    onStop() {
      started = false;
      if (retryTimer !== null) {
        try { clearTimeout(retryTimer); } catch (_) {}
        retryTimer = null;
      }
      try { patcher?.unpatchAll?.(NAME); } catch (error) {
        console.warn("[Local Username] Unpatch failed", error);
      }
    },

    getSettingsPanel: SettingsPanel
  };

  try {
    if (typeof enmity?.plugins?.registerPlugin !== "function") {
      console.warn("[Local Username] Distra Enmity bridge unavailable; plugin not registered.");
      return;
    }
    enmity.plugins.registerPlugin(plugin);
  } catch (error) {
    console.warn("[Local Username] Registration failed; skipping plugin.", error);
  }
})();
