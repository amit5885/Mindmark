import axios from "axios";
import { useEffect, useState } from "react";
import { BACKEND_URL } from "../config";

export function useContent() {
  const [content, setContent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchContent = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/v1/content`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      setContent(response.data);
      setLoading(false);
    } catch (err) {
      console.error("Error fetching content:", err);
      setError("Failed to fetch content");
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContent();
    const interval = setInterval(() => {
      fetchContent();
    }, 30 * 1000); //

    return () => {
      clearInterval(interval);
    };
  }, []);

  return { content, loading, error };
}
