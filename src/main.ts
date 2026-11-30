import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";
import { applyTheme, initialTheme } from "./services/theme";

applyTheme(initialTheme()); // antes de montar: sin parpadeo

createApp(App).mount("#app");
