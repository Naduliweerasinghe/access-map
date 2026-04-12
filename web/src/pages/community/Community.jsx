import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { MessageCircle, Heart, Send, ChevronDown, Plus, MessageSquare, Link2, User } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  addCommunityComment,
  addCommunityReply,
  getCommunityFeed,
  toggleCommunityLike,
  voteCommunityPoll,
} from "@/services/communityService";
import { useAuth } from "@/context/authContext";
import CreatePost from "./CreatePost";

const formatAgo = (date) => {
  if (!date) return "";
  const ms = new Date() - new Date(date);
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

export default function Community() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [likeLoading, setLikeLoading] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyOpen, setReplyOpen] = useState({});
  const [commentOpen, setCommentOpen] = useState({});
  const [isCreateOpen, setIsCreateOpen] = useState(() => {
    return location.pathname === "/community/create";
  });

  const fetchFeed = async () => {
    setLoading(true);
    try {
      const res = await getCommunityFeed();
      setPosts(res.data.data || []);
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not load community feed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, []);

  const setComment = (postId, value) => {
    setCommentDrafts((prev) => ({ ...prev, [postId]: value }));
  };

  const setReply = (commentId, value) => {
    setReplyDrafts((prev) => ({ ...prev, [commentId]: value }));
  };

  const toggleComments = (postId) => {
    setCommentOpen((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const submitLike = async (postId) => {
    if (!isAuthenticated) {
      toast.error("Please log in to like posts.");
      return;
    }

    setLikeLoading((prev) => ({ ...prev, [postId]: true }));
    try {
      await toggleCommunityLike(postId);
      const uid = user?._id || user?.id;
      setPosts((prev) =>
        prev.map((post) => {
          if (post._id !== postId) return post;

          const alreadyLiked = post.likes?.some((like) =>
            (like?._id || like || "").toString() === uid?.toString()
          );

          const nextLikes = alreadyLiked
            ? (post.likes || []).filter(
                (like) => (like?._id || like || "").toString() !== uid?.toString()
              )
            : [...(post.likes || []), uid];

          return { ...post, likes: nextLikes };
        })
      );
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not update like status.");
    } finally {
      setLikeLoading((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const submitPollVote = async (postId, optionIndex) => {
    if (!isAuthenticated) {
      toast.error("Please log in to vote in polls.");
      return;
    }

    try {
      await voteCommunityPoll(postId, optionIndex);
      toast.success("Your vote has been recorded.");
      await fetchFeed();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Unable to record your vote.");
    }
  };

  const getPollSelection = (post) => {
    if (!user || !post.poll?.options?.length) return -1;
    const uid = user._id || user.id;
    return post.poll.options.findIndex((option) =>
      option.voters?.some((voter) => voter?.toString() === uid?.toString())
    );
  };

  const submitComment = async (postId) => {
    if (!isAuthenticated) {
      toast.error("Please log in to add a comment.");
      return;
    }

    const text = (commentDrafts[postId] || "").trim();
    if (!text) {
      toast.error("Comment cannot be empty.");
      return;
    }

    try {
      await addCommunityComment(postId, text);
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      toast.success("Comment added.");
      await fetchFeed();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not post comment.");
    }
  };

  const submitReply = async (postId, commentId) => {
    if (!isAuthenticated) {
      toast.error("Please log in to reply.");
      return;
    }

    const text = (replyDrafts[commentId] || "").trim();
    if (!text) {
      toast.error("Reply cannot be empty.");
      return;
    }

    try {
      await addCommunityReply(postId, commentId, text);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: "" }));
      setReplyOpen((prev) => ({ ...prev, [commentId]: false }));
      toast.success("Reply posted.");
      await fetchFeed();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Could not post reply.");
    }
  };

  const renderUser = (person) => {
    if (!person) return "Anonymous";
    if (typeof person === "string") return person;

    const fullName = person.fullName || `${person.firstName || ""}${person.lastName ? ` ${person.lastName}` : ""}`.trim();
    if (fullName) return fullName;

    if (person.name) return person.name;
    if (person.email) return person.email.split("@")[0];

    return "Anonymous";
  };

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
        bodyText: description.replace(urlMatch[1], "").trim()
      };
    }

    return { url: "", bodyText: description.trim() };
  };

  const renderLinkSection = (description) => {
    const { url, bodyText } = parseLinkPost(description);

    return (
      <div className="space-y-4 rounded-3xl border border-border bg-background p-4">
        <div className="flex items-start gap-2">
          <Link2 className="mt-1 h-4 w-4 text-primary" />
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

  const isLiked = (post) => {
    if (!user) return false;
    if (!post.likes) return false;
    const uid = user._id || user.id;
    return post.likes.some((like) => (like?._id || like || "").toString() === uid.toString());
  };

  const sortedPosts = useMemo(() => {
    return [...posts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [posts]);

  return (
    <>
      <main className="min-h-screen bg-background text-foreground">
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          {loading ? (
            <div className="flex min-h-[55vh] items-center justify-center">
              <Spinner className="h-12 w-12 text-primary" />
            </div>
          ) : sortedPosts.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">
              No community posts yet. Be the first to share your accessibility story.
            </div>
          ) : (
            <div className="space-y-5">
              {sortedPosts.map((post) => (
                <Card key={post._id} className="bg-card">
                  <CardHeader className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <CardTitle className="text-lg font-bold text-foreground">{post.title || "Untitled post"}</CardTitle>
                      <CardDescription className="text-sm sm:text-base">
                        {renderUser(post.author)} • {formatAgo(post.createdAt)}
                        {post.place ? ` • ${post.place}` : ""}
                      </CardDescription>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() => submitLike(post._id)}
                        disabled={Boolean(likeLoading[post._id])}
                        className={`inline-flex flex-shrink-0 items-center gap-2 rounded-full whitespace-nowrap px-3 py-2 text-sm font-semibold transition ${isLiked(post) ? "bg-emerald-100 text-emerald-700" : "bg-muted hover:bg-muted/80 text-foreground"} ${likeLoading[post._id] ? "cursor-not-allowed opacity-70" : ""}`}
                      >
                        <Heart className="h-4 w-4" />
                        {isLiked(post) ? "Unlike" : "Like"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleComments(post._id)}
                        className="inline-flex flex-shrink-0 items-center gap-2 rounded-full whitespace-nowrap border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground transition hover:bg-muted"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {post.comments?.length || 0} comments
                      </button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {post.postType === "Link" ? (
                      renderLinkSection(post.description)
                    ) : post.postType === "Poll" && post.poll?.question ? (
                      <div className="space-y-4 rounded-3xl border border-border bg-background p-4">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{post.poll.question}</p>
                          <p className="text-xs text-muted-foreground">Tap an option to vote{isAuthenticated ? "" : " (login required)"}</p>
                        </div>
                        <div className="space-y-3">
                          {post.poll.options.map((option, index) => {
                            const totalVotes = post.poll.options.reduce((sum, opt) => sum + (opt.votes || 0), 0);
                            const percent = totalVotes > 0 ? Math.round(((option.votes || 0) / totalVotes) * 100) : 0;
                            const selectedIndex = getPollSelection(post);
                            const selected = selectedIndex === index;

                            return (
                              <button
                                key={`${post._id}-poll-option-${index}`}
                                type="button"
                                disabled={!isAuthenticated}
                                onClick={() => submitPollVote(post._id, index)}
                                className={`w-full rounded-3xl border px-4 py-4 text-left transition ${selected ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/70"} ${!isAuthenticated ? "cursor-not-allowed opacity-70" : ""}`}
                              >
                                <div className="flex items-center justify-between gap-4">
                                  <span className="text-sm font-medium text-foreground">{option.label}</span>
                                  <span className="text-xs font-semibold text-muted-foreground">{option.votes || 0} vote{(option.votes || 0) === 1 ? "" : "s"}</span>
                                </div>
                                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="h-full rounded-full bg-primary"
                                    style={{ width: `${percent}%` }}
                                  />
                                </div>
                                <div className="mt-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{percent}%</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm leading-relaxed text-muted-foreground">{post.description || "No description provided."}</p>
                    )}

                    {post.images?.length > 0 && (
                      <div className="overflow-hidden rounded-3xl border border-border bg-muted">
                        {(() => {
                          const firstMedia = post.images[0];
                          const source =
                            typeof firstMedia === 'string'
                              ? firstMedia
                              : firstMedia.url || (firstMedia.fileId ? `/api/v1/community/media/${firstMedia.fileId}` : '');
                          const mimeType = typeof firstMedia === 'object' ? firstMedia.mimeType : undefined;
                          const isVideo = mimeType?.startsWith('video/') || /\.(mp4|webm|ogg|mov)$/i.test(source);
                          return isVideo ? (
                            <video
                              src={source}
                              controls
                              className="h-72 w-full object-cover"
                            />
                          ) : (
                            <img
                              src={source}
                              alt={post.title || "Community post media"}
                              className="h-72 w-full object-cover"
                            />
                          );
                        })()}
                      </div>
                    )}

                    {commentOpen[post._id] && (
                      <div className="space-y-4 rounded-3xl border border-border bg-background p-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-foreground">Comments</p>
                          <span className="text-xs text-muted-foreground">{post.comments?.length || 0} total</span>
                        </div>

                        <div className="space-y-4">
                          {(post.comments || []).map((comment) => (
                            <div key={comment._id || `${post._id}-${Math.random()}`} className="rounded-2xl border border-border bg-muted/70 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{renderUser(comment.user)}</p>
                                  <p className="text-xs text-muted-foreground">{formatAgo(comment.createdAt)}</p>
                                </div>
                              </div>
                              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{comment.content}</p>

                              <div className="mt-3 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setReplyOpen((prev) => ({ ...prev, [comment._id]: !prev[comment._id] }))}
                                  className="text-xs font-medium text-primary hover:text-primary/80"
                                >
                                  Reply
                                  <ChevronDown className={`ml-1 h-3 w-3 transition-transform ${replyOpen[comment._id] ? "rotate-180" : ""}`} />
                                </button>
                              </div>

                              {replyOpen[comment._id] && (
                                <div className="mt-3 space-y-3">
                                  <textarea
                                    value={replyDrafts[comment._id] || ""}
                                    onChange={(e) => setReply(comment._id, e.target.value)}
                                    rows={2}
                                    placeholder="Write a reply..."
                                    className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
                                  />
                                  <div className="flex justify-end">
                                    <Button size="sm" onClick={() => submitReply(post._id, comment._id)}>
                                      <Send className="mr-1 h-3.5 w-3.5" /> Reply
                                    </Button>
                                  </div>
                                </div>
                              )}

                              {(comment.replies || []).length > 0 && (
                                <div className="mt-4 space-y-3 border-l-2 border-muted/40 pl-4">
                                  {comment.replies.map((reply) => (
                                    <div key={reply._id || `${comment._id}-${Math.random()}`} className="rounded-2xl bg-background p-3">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-foreground">{renderUser(reply.user)}</span>
                                        <span className="text-[11px] text-muted-foreground">{formatAgo(reply.createdAt)}</span>
                                      </div>
                                      <p className="mt-2 text-sm text-muted-foreground">{reply.content}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="rounded-2xl border border-border bg-muted p-4">
                          <p className="text-xs font-medium text-muted-foreground">Add a comment</p>
                          <textarea
                            value={commentDrafts[post._id] || ""}
                            onChange={(e) => setComment(post._id, e.target.value)}
                            rows={3}
                            placeholder={isAuthenticated ? "Share helpful insights..." : "Login to comment..."}
                            disabled={!isAuthenticated}
                            className="mt-3 w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
                          />
                          <div className="mt-3 flex justify-end">
                            <Button onClick={() => submitComment(post._id)} disabled={!isAuthenticated}>
                              <Plus className="mr-1 h-3.5 w-3.5" /> Post Comment
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <div className="fixed right-6 bottom-6 z-50 flex flex-col gap-3">
          <button
            type="button"
            className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-2xl shadow-secondary/20 transition hover:bg-secondary/90 focus:outline-none focus:ring-2 focus:ring-secondary/50"
            onClick={() => navigate('/community/profile')}
            aria-label="Open community profile"
          >
            <User className="h-6 w-6" />
          </button>
          <button
            type="button"
            className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl shadow-primary/20 transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/50"
            onClick={() => setIsCreateOpen(true)}
            aria-label="Create new post"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        <CreatePost
          open={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onPostCreated={async () => {
            await fetchFeed();
            setIsCreateOpen(false);
          }}
        />
      </main>
    </>
  );
}
