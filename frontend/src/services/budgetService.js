import api from "./api";

export const budgetService = {
  async getBudget(params = {}) {
    const { data } = await api.get("/budgets", { params });
    return data;
  },

  async createBudget(payload) {
    const { data } = await api.post("/budgets", payload);
    return data;
  },

  async upsertBudget(payload) {
    const { data } = await api.put("/budgets", payload);
    return data;
  },
};
