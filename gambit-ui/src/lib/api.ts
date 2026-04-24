import axios from 'axios'

// In production (Vercel): VITE_API_URL points to Railway backend
// In development: relative /api is proxied by Vite to localhost:8000
const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api`
  : '/api'

const api = axios.create({
  baseURL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    console.error('API error:', err.response?.data?.detail || err.message)
    return Promise.reject(err)
  }
)

export default api
