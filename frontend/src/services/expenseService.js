import api from "./api";

export const expenseService = {
  async getExpenses(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, val]) => val !== undefined && val !== null && val !== ""
      )
    );
    const { data } = await api.get("/expenses", { params: cleanParams });
    return data;
  },

  async getExpenseById(id) {
    const { data } = await api.get(`/expenses/${id}`);
    return data;
  },

  async createExpense(payload) {
    const { data } = await api.post("/expenses", payload);
    return data;
  },

  async updateExpense(id, payload) {
    const { data } = await api.put(`/expenses/${id}`, payload);
    return data;
  },

  async deleteExpense(id) {
    const { data } = await api.delete(`/expenses/${id}`);
    return data;
  },
};
