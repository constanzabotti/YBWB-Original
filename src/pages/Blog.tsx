import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-fit-track";
import { useBlogPosts, useCreateBlogPost, useToggleBlogLike, useToggleBlogSave } from "@/hooks/use-fit-track";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Heart, Bookmark, Newspaper, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { WHITE_LABEL_CONFIG } from "@/config/theme";
import { useTranslation } from "react-i18next";

export default function Blog() {
  const { user } = useAuth();
  const { data: profile } = useProfile(user?.id);
  const { data: posts, isLoading } = useBlogPosts();
  const createPost = useCreateBlogPost();
  const toggleLike = useToggleBlogLike();
  const toggleSave = useToggleBlogSave();
  const { t } = useTranslation();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const isTrainer = profile?.role === "trainer";

  const handlePublish = () => {
    if (!title.trim() || !content.trim()) return;
    createPost.mutate(
      { title: title.trim(), content: content.trim() },
      {
        onSuccess: () => {
          setTitle("");
          setContent("");
        },
      }
    );
  };

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-display font-bold flex items-center gap-2">
          <Newspaper className="w-7 h-7 text-primary" /> {t('blog.title')} {WHITE_LABEL_CONFIG.brandName}
        </h1>
        <p className="text-muted-foreground">{t('blog.subtitle')}</p>
      </div>

      {isTrainer && (
        <Card className="glass-card overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" /> {t('blog.newPost')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder={t('blog.titlePlaceholder')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="input-blog-title"
            />
            <Textarea
              placeholder={t('blog.contentPlaceholder')}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-28"
              data-testid="input-blog-content"
            />
            <Button
              className="w-full neon-gradient text-black font-bold"
              onClick={handlePublish}
              disabled={!title.trim() || !content.trim() || createPost.isPending}
              data-testid="button-publish-post"
            >
              {createPost.isPending ? t('blog.publishing') : t('blog.publish')}
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">{t('blog.loading')}</div>
      ) : posts && posts.length > 0 ? (
        <div className="space-y-6">
          {posts.map((post) => (
            <Card key={post.id} className="glass-card overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-xl">{post.title}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {post.createdAt ? new Date(post.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : ""}
                </p>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-line text-foreground/90">{post.content}</p>
                <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border/40">
                  <button
                    type="button"
                    onClick={() => toggleLike.mutate(post.id)}
                    className={cn(
                      "flex items-center gap-1.5 text-sm font-medium transition-colors",
                      post.likedByMe ? "text-primary" : "text-muted-foreground hover:text-primary"
                    )}
                    data-testid={`button-like-post-${post.id}`}
                  >
                    <Heart className={cn("w-4 h-4", post.likedByMe && "fill-primary")} />
                    {post.likeCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSave.mutate(post.id)}
                    className={cn(
                      "flex items-center gap-1.5 text-sm font-medium transition-colors",
                      post.savedByMe ? "text-primary" : "text-muted-foreground hover:text-primary"
                    )}
                    data-testid={`button-save-post-${post.id}`}
                  >
                    <Bookmark className={cn("w-4 h-4", post.savedByMe && "fill-primary")} />
                    {post.savedByMe ? t('blog.saved') : t('blog.save')}
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-muted/30 rounded-3xl border-2 border-dashed border-muted">
          <Newspaper className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-bold">{t('blog.noPosts')}</h3>
          <p className="text-muted-foreground">
            {isTrainer ? t('blog.noPostsTrainer') : t('blog.noPostsStudent')}
          </p>
        </div>
      )}
    </div>
  );
}
