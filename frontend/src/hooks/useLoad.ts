import { useEffect, useState } from "react";
import { message } from "../services/api";
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    load()
      .then((value) => {
        if (current) setData(value);
      })
      .catch((err) => {
        if (current) setError(message(err));
      });
    return () => {
      current = false;
    };
  }, [revision]);
  return {
    data,
    error,
    reload: () => {
      setError("");
      setData(undefined);
      setRevision((v) => v + 1);
    },
  };
}
