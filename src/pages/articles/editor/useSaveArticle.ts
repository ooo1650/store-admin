import { useMutation, useQueryClient } from "@tanstack/react-query";
import { patch, post } from "../../../api/client";
import type { ArticleDetail } from "../../../api/types";

export function useSaveArticle(id?: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<ArticleDetail>) =>
      id ? patch<ArticleDetail>(`/articles/${id}/`, body) : post<ArticleDetail>("/articles/", body),
    onSuccess: (a) => {
      qc.setQueryData(["article", a.id], a);
      qc.invalidateQueries({ queryKey: ["articles"] });
    },
  });
}
