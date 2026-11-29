import api from "./api";

export const dashboardService = {
  async getDashboard(params = {}) {
    const { data } = await api.get("/dashboard", { params });
    return data;
  },
};

export const analyticsService = {
  async getAnalytics(params = {}) {
    const { data } = await api.get("/analytics", { params });
    return data;
  },
};

export const settingsService = {
  async getProfile() {
    const { data } = await api.get("/settings/profile");
    return data;
  },

  async updateProfile(payload) {
    const { data } = await api.put("/settings/profile", payload);
    return data;
  },

  async resetData() {
    const { data } = await api.delete("/settings/reset");
    return data;
  },
};

export const insightsService = {
  async getInsights(params = {}) {
    const { data } = await api.get("/insights", { params });
    return data;
  },
};

export const aiService = {
  async predictCategory(description, signal = undefined) {
    const { data } = await api.post(
      "/ai/predict-category",
      { description },
      { signal }
    );
    return data;
  },
};
