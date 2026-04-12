import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ArrowLeft, Edit3, Save, Trash2, X, Link2 as LinkIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/context/authContext";
import {
  getMyCommunityPosts,
  updateCommunityPost,
  deleteCommunityPost,
} from "@/services/communityService";

const parseLinkPost = (description = "") => {
  if (typeof description !== "string") {
    return { url: "", bodyText: "" };
  }

  const linkHeader = description.match(/^Link:\s*(\S+)(?:[\s\r\n]+([\s\S]*))?/i);
  if (linkHeader) {
    return { url: linkHeader[1].trim(), bodyText: (linkHeader[2] || "").trim() };
  }

  const urlMatch = description.match(/(https?:\/\/[^\s]+)/i);
  if (urlMatch) {
    return {
      url: urlMatch[1].trim(),
      bodyText: description.replace(urlMatch[1], "").trim(),
    };
  }

  return { url: "", bodyText: description.trim() };
};

const renderLinkSection = (description) => {
  const { url, bodyText } = parseLinkPost(description);
  return (
    <div className="space-y-4 rounded-3xl border border-border bg-background p-4">
      <div className="flex items-start gap-2">
        <LinkIcon className="mt-1 h-4 w-4 text-primary" />
        <div>
          <p className="text-sm font-semibold text-foreground">Link</p>
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-1 block text-sm font-medium text-primary underline-offset-2 hover:underline break-words"
            >
              {url}
            </a>
          ) : (
            <p className="text-sm text-muted-foreground">Link not available</p>
          )}
        </div>
      </div>
      {bodyText ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{bodyText}</p>
      ) : null}
    </div>
  );
};

const renderPollSection = (post) => {
  if (!post.poll?.question) return null;
  const totalVotes = post.poll.options.reduce((sum, opt) => sum + (opt.votes || 0), 0);
  return (
    <div className="space-y-4 rounded-3xl border border-border bg-background p-4">
      <div>
        <p className="text-sm font-semibold text-foreground">{post.poll.question}</p>
        <p className="text-xs text-muted-foreground">Poll results</p>
      </div>
      <div className="space-y-3">
        {post.poll.options.map((option, index) => {
          const percent = totalVotes > 0 ? Math.round(((option.votes || 0) / totalVotes) * 100) : 0;
          return (
            <div key={`${post._id}-poll-option-${index}`} className="rounded-3xl border border-border bg-background px-4 py-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-foreground">{option.label}</span>
                <span className="text-xs font-semibold text-muted-foreground">{option.votes || 0} vote{(option.votes || 0) === 1 ? "" : "s"}</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
              </div>
              <div className="mt-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{percent}%</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const renderMediaPreview = (images, title) => {
  if (!images?.length) return null;
  const firstMedia = images[0];
  const source =
    typeof firstMedia === "string"
      ? firstMedia
      : firstMedia.url || (firstMedia.fileId ? `/api/v1/community/media/${firstMedia.fileId}` : "");
  const mimeType = typeof firstMedia === "object" ? firstMedia.mimeType : undefined;
  const isVideo = mimeType?.startsWith("video/") || /\.(mp4|webm|ogg|mov)$/i.test(source);
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-muted">
      {isVideo ? (
        <video src={source} controls className="h-72 w-full object-cover" />
      ) : (
        <img src={source} alt={title || "Community post media"} className="h-72 w-full object-cover" />
      )}
    </div>
  );
};

export default function CommunityProfile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPostId, setEditingPostId] = useState(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    postType: "Text",
    linkUrl: "",
    bodyText: "",
    pollQuestion: "",
    pollOptions: ["", ""],
  });
  const [savingPostId, setSavingPostId] = useState(null);
  const [deletingPostId, setDeletingPostId] = useState(null);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const res = await getMyCommunityPosts();
      setPosts(res.data.data || []);
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not load your posts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const startEdit = (post) => {
    const parsedLink = post.postType === "Link" ? parseLinkPost(post.description) : { url: "", bodyText: "" };
    const pollQuestion = post.postType === "Poll" ? post.poll?.question || "" : "";
    const pollOptions = post.postType === "Poll" ? (post.poll?.options || []).map((option) => option.label) : ["", ""];

    setEditingPostId(post._id);
    setEditForm({
      title: post.title || "",
      description: post.description || "",
      postType: post.postType || "Text",
      linkUrl: parsedLink.url,
      bodyText: parsedLink.bodyText,
      pollQuestion,
      pollOptions: pollOptions.length >= 2 ? pollOptions : ["", ""],
    });
  };

  const cancelEdit = () => {
    setEditingPostId(null);
    setEditForm({
      title: "",
      description: "",
      postType: "Text",
      linkUrl: "",
      bodyText: "",
      pollQuestion: "",
      pollOptions: ["", ""],
    });
  };

  const handleEditChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  const savePost = async (postId) => {
    const trimmedTitle = editForm.title.trim();
    if (!trimmedTitle) {
      toast.error("Title cannot be empty.");
      return;
    }

    let description = editForm.description.trim();
    const updates = { title: trimmedTitle };

    if (editForm.postType === "Link") {
      if (!editForm.linkUrl.trim()) {
        toast.error("Link URL cannot be empty.");
        return;
      }
      description = `Link: ${editForm.linkUrl.trim()}`;
      if (editForm.bodyText.trim()) {
        description += `\n${editForm.bodyText.trim()}`;
      }
      updates.description = description;
    } else if (editForm.postType === "Poll") {
      const question = editForm.pollQuestion.trim();
      const options = editForm.pollOptions.map((option) => option.trim()).filter(Boolean);
      if (!question) {
        toast.error("Poll question cannot be empty.");
        return;
      }
      if (options.length < 2) {
        toast.error("Poll requires at least 2 valid options.");
        return;
      }
      description = `${question}\n${options.map((option, index) => `${index + 1}. ${option}`).join("\n")}`;
      updates.description = description;
      updates.pollQuestion = question;
      updates.pollOptions = options;
    } else {
      updates.description = description;
    }

    if (editForm.postType !== "Images & Videos" && !updates.description) {
      toast.error("Description cannot be empty.");
      return;
    }

    setSavingPostId(postId);
    try {
      await updateCommunityPost(postId, updates);
      toast.success("Post updated successfully.");
      await fetchPosts();
      cancelEdit();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Unable to update post.");
    } finally {
      setSavingPostId(null);
    }
  };

  const removePost = async (postId) => {
    if (!window.confirm("Delete this post?")) return;

    setDeletingPostId(postId);
    try {
      await deleteCommunityPost(postId);
      toast.success("Post deleted.");
      await fetchPosts();
      if (editingPostId === postId) {
        cancelEdit();
      }
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Unable to delete post.");
    } finally {
      setDeletingPostId(null);
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Community profile</p>
            <h1 className="mt-3 text-3xl font-bold text-foreground">{`${user?.firstName || user?.name || "Your"}${user?.lastName ? ` ${user.lastName}` : ""}`} posts</h1>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button variant="outline" size="sm" onClick={() => navigate("/community")}> 
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to feed
            </Button>
            {user && (
              <div className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                Logged in as <span className="font-semibold text-foreground">{user.firstName || user.name || "You"}</span>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-[55vh] items-center justify-center">
            <Spinner className="h-12 w-12 text-primary" />
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">
            You have not created any community posts yet.
          </div>
        ) : (
          <div className="space-y-5">
            {posts.map((post) => {
              const isEditing = editingPostId === post._id;
              const { url, bodyText } = parseLinkPost(post.description);

              return (
                <Card key={post._id} className="bg-card">
                  <CardHeader className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <CardTitle className="text-lg font-bold text-foreground">
                        {post.title || "Untitled post"}
                      </CardTitle>
                      <CardDescription className="text-sm sm:text-base">
                        {post.postType} • {new Date(post.createdAt).toLocaleString()}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isEditing ? (
                        <>
                          <Button variant="outline" size="sm" onClick={cancelEdit}>
                            <X className="mr-2 h-4 w-4" /> Cancel
                          </Button>
                          <Button size="sm" onClick={() => savePost(post._id)} disabled={savingPostId === post._id}>
                            <Save className="mr-2 h-4 w-4" />
                            {savingPostId === post._id ? "Saving..." : "Save"}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button variant="outline" size="sm" onClick={() => startEdit(post)}>
                            <Edit3 className="mr-2 h-4 w-4" /> Edit
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => removePost(post._id)}
                            disabled={deletingPostId === post._id}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            {deletingPostId === post._id ? "Deleting..." : "Delete"}
                          </Button>
                        </>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {isEditing ? (
                      <div className="space-y-4">
                        <div>
                          <label className="mb-2 block text-sm font-medium text-foreground">Title</label>
                          <input
                            value={editForm.title}
                            onChange={(event) => handleEditChange("title", event.target.value)}
                            className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                        {editForm.postType === "Link" ? (
                          <>
                            <div>
                              <label className="mb-2 block text-sm font-medium text-foreground">Link URL</label>
                              <input
                                type="url"
                                value={editForm.linkUrl}
                                onChange={(event) => handleEditChange("linkUrl", event.target.value)}
                                className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                              />
                            </div>
                            <div>
                              <label className="mb-2 block text-sm font-medium text-foreground">Optional body text</label>
                              <textarea
                                rows={4}
                                value={editForm.bodyText}
                                onChange={(event) => handleEditChange("bodyText", event.target.value)}
                                className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                              />
                            </div>
                          </>
                        ) : editForm.postType === "Poll" ? (
                          <>
                            <div>
                              <label className="mb-2 block text-sm font-medium text-foreground">Poll Question</label>
                              <textarea
                                rows={3}
                                value={editForm.pollQuestion}
                                onChange={(event) => handleEditChange("pollQuestion", event.target.value)}
                                className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                              />
                            </div>
                            <div className="space-y-3">
                              <label className="mb-2 block text-sm font-medium text-foreground">Answer options</label>
                              {editForm.pollOptions.map((option, index) => (
                                <div key={index} className="flex items-center gap-3">
                                  <input
                                    value={option}
                                    onChange={(event) => handleEditChange("pollOptions", editForm.pollOptions.map((opt, idx) => idx === index ? event.target.value : opt))}
                                    placeholder={`Option ${index + 1}`}
                                    className="flex-1 rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                  />
                                </div>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div>
                            <label className="mb-2 block text-sm font-medium text-foreground">Description</label>
                            <textarea
                              rows={6}
                              value={editForm.description}
                              onChange={(event) => handleEditChange("description", event.target.value)}
                              className="w-full rounded-3xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        {post.postType === "Link" ? (
                          renderLinkSection(post.description)
                        ) : post.postType === "Poll" ? (
                          renderPollSection(post)
                        ) : (
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {post.description || "No description provided."}
                          </p>
                        )}

                        {renderMediaPreview(post.images, post.title)}
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
