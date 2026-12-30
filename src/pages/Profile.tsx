import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";
import { useAuthRedirect } from "@/hooks/useAuthRedirect";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { usePageHeader } from "@/contexts/HeaderContext";
import { useOnboarding } from "@/contexts/OnboardingContext";
import { useNavigate } from "react-router-dom";
import { Film, Tv, Gamepad2, Book, Mic, User, Save, ChevronUp, ChevronDown, BookOpen, Sparkles, Newspaper, Settings, BarChart2, LogOut } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { GraphTypeSelector, type GraphType } from "@/components/ui/GraphTypeSelector";
import { RatingSystemSelector, type RatingSystem } from "@/components/ui/RatingSystemSelector";

const Profile = () => {
  const { isAuthenticated, isLoading: authLoading } = useAuthRedirect({
    message: "Please sign in to access your profile and customize your preferences."
  });
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  // Saving before the stored profile has loaded would replace it with blanks
  const [profileState, setProfileState] = useState<"loading" | "loaded" | "failed">("loading");
  const { start: replayTour } = useOnboarding();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({
    username: "",
    preferred_media_types: [] as Array<{type: string, priority: number}>,
    hidden_media_types: [] as string[],
    graph_type: "curve" as GraphType,
    rating_ui: "buttons" as RatingSystem,
  });

  usePageHeader({
    title: "Settings",
    subtitle: "Manage your account preferences",
    showBackButton: true,
    showHomeButton: true,
  });

  const mediaTypes = [
    { id: "Movie", label: "Movies", icon: Film },
    { id: "TV Show", label: "TV Shows", icon: Tv },
    { id: "Anime", label: "Anime", icon: Sparkles },
    { id: "Manga", label: "Manga", icon: BookOpen },
    { id: "Webtoons", label: "Webtoons", icon: Newspaper },
    { id: "Game", label: "Games", icon: Gamepad2 },
    { id: "Book", label: "Books", icon: Book },
    { id: "Podcast", label: "Podcasts", icon: Mic },
  ];

  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;

    setProfileState("loading");
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('username, preferred_media_types, hidden_media_types, graph_type, rating_ui')
        .eq('id', user.id)
        .maybeSingle();

      // Handle the case where graph_type column doesn't exist yet
      if (error && (error as any).code === '42703') {
        console.warn('graph_type column not found in profiles table. Loading profile without graph_type.');
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('profiles')
          .select('username, preferred_media_types, hidden_media_types')
          .eq('id', user.id)
          .maybeSingle();
        
        if (fallbackError) throw fallbackError;
        
        if (fallbackData) {
          const preferences = Array.isArray((fallbackData as any).preferred_media_types) 
            ? ((fallbackData as any).preferred_media_types as Array<{type: string, priority: number}>)
            : [];
          setProfile({
            username: (fallbackData as any).username || "",
            preferred_media_types: preferences,
            hidden_media_types: Array.isArray((fallbackData as any).hidden_media_types) ? (fallbackData as any).hidden_media_types as string[] : [],
            graph_type: "curve", // Default since column may not exist
            rating_ui: "buttons",
          });
        }
        setProfileState("loaded");
        return;
      }

      if (error) throw error;

      if (data) {
        // Handle the JSONB format from database
        const preferences = Array.isArray((data as any).preferred_media_types) 
          ? ((data as any).preferred_media_types as Array<{type: string, priority: number}>)
          : [];
        setProfile({
          username: (data as any).username || "",
          preferred_media_types: preferences,
          hidden_media_types: Array.isArray((data as any).hidden_media_types) ? (data as any).hidden_media_types as string[] : [],
          graph_type: (data as any).graph_type || "curve",
          rating_ui: (data as any).rating_ui || "buttons",
        });
      }
      setProfileState("loaded");
    } catch (error) {
      console.error('Error loading profile:', error);
      setProfileState("failed");
      toast({
        title: "Error loading profile",
        description: "Please try again.",
        variant: "destructive",
      });
    }
  };

  const togglePreference = (mediaType: string) => {
    setProfile(prev => {
      const exists = prev.preferred_media_types.find(p => p.type === mediaType);
      if (exists) {
        return {
          ...prev,
          preferred_media_types: prev.preferred_media_types
            .filter(p => p.type !== mediaType)
            .sort((a, b) => a.priority - b.priority)
            .map((p, index) => ({ ...p, priority: index + 1 }))
        };
      } else {
        const newPriority = Math.max(0, ...prev.preferred_media_types.map(p => p.priority)) + 1;
        return {
          ...prev,
          preferred_media_types: [...prev.preferred_media_types, { type: mediaType, priority: newPriority }]
        };
      }
    });
  };

  const updatePriority = (mediaType: string, newPriority: number) => {
    setProfile(prev => ({
      ...prev,
      preferred_media_types: prev.preferred_media_types.map(p => 
        p.type === mediaType ? { ...p, priority: newPriority } : p
      )
    }));
  };

  const toggleHidden = (mediaType: string) => {
    setProfile(prev => {
      const isHidden = prev.hidden_media_types.includes(mediaType);
      return {
        ...prev,
        hidden_media_types: isHidden
          ? prev.hidden_media_types.filter(t => t !== mediaType)
          : [...prev.hidden_media_types, mediaType]
      };
    });
  };

  const moveUp = (mediaType: string) => {
    const currentItem = profile.preferred_media_types.find(p => p.type === mediaType);
    if (!currentItem || currentItem.priority === 1) return;
    
    const itemAbove = profile.preferred_media_types.find(p => p.priority === currentItem.priority - 1);
    if (itemAbove) {
      updatePriority(currentItem.type, currentItem.priority - 1);
      updatePriority(itemAbove.type, itemAbove.priority + 1);
    }
  };

  const moveDown = (mediaType: string) => {
    const currentItem = profile.preferred_media_types.find(p => p.type === mediaType);
    const maxPriority = Math.max(...profile.preferred_media_types.map(p => p.priority));
    if (!currentItem || currentItem.priority === maxPriority) return;
    
    const itemBelow = profile.preferred_media_types.find(p => p.priority === currentItem.priority + 1);
    if (itemBelow) {
      updatePriority(currentItem.type, currentItem.priority + 1);
      updatePriority(itemBelow.type, itemBelow.priority - 1);
    }
  };

  const handleSave = async () => {
    if (!user || profileState !== "loaded") return;

    setLoading(true);
    try {
      // Try to save with graph_type first
      let { error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          username: profile.username,
          preferred_media_types: profile.preferred_media_types,
          hidden_media_types: profile.hidden_media_types,
          graph_type: profile.graph_type,
          rating_ui: profile.rating_ui,
        });

      // If graph_type column doesn't exist, save without it
      if (error && (error as any).code === '42703') {
        console.warn('graph_type column not found. Saving profile without graph_type.');
        const { error: fallbackError } = await supabase
          .from('profiles')
          .upsert({
            id: user.id,
            username: profile.username,
            preferred_media_types: profile.preferred_media_types,
            hidden_media_types: profile.hidden_media_types
          });
        error = fallbackError;
      }

      if (error) throw error;

      toast({
        title: "Profile updated",
        description: "Your preferences have been saved successfully.",
      });
    } catch (error) {
      console.error('Error updating profile:', error);
      toast({
        title: "Error updating profile",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-12">
          <div className="text-sm text-muted-foreground">Loading...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    // This will never show because useAuthRedirect handles the redirect automatically
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl mobile-safe-bottom">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Settings
          </CardTitle>
          <CardDescription>
            Update your account information and media preferences
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={user.email || ""}
              disabled
              className="bg-muted"
            />
            <p className="text-xs text-muted-foreground">
              Email cannot be changed
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              type="text"
              placeholder="Enter your username"
              value={profile.username}
              onChange={(e) => setProfile(prev => ({ ...prev, username: e.target.value }))}
            />
          </div>

          <div className="space-y-3">
            <Label>Media Preferences</Label>
            <p className="text-sm text-muted-foreground">
              Select the types of media you're most interested in. This helps us personalize your experience.
            </p>
            <div className="space-y-3">
              {/* Selected preferences with priority controls */}
              {[...profile.preferred_media_types]
                .sort((a, b) => a.priority - b.priority)
                .map((pref) => {
                  const mediaType = mediaTypes.find(type => type.id === pref.type);
                  if (!mediaType) return null;
                  const Icon = mediaType.icon;
                  
                  return (
                    <div
                      key={pref.type}
                      className="flex items-center justify-between p-3 border border-primary bg-primary/5 rounded-md"
                    >
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          checked={true}
                          onCheckedChange={() => togglePreference(pref.type)}
                        />
                        <Icon className="h-4 w-4" />
                        <span className="text-sm">{mediaType.label}</span>
                        <span className="text-xs text-muted-foreground">Priority {pref.priority}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => moveUp(pref.type)}
                          disabled={pref.priority === 1}
                          aria-label={`Move ${mediaType.label} up`}
                          className="h-9 w-9 p-0"
                        >
                          <ChevronUp className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => moveDown(pref.type)}
                          disabled={pref.priority === Math.max(...profile.preferred_media_types.map(p => p.priority))}
                          aria-label={`Move ${mediaType.label} down`}
                          className="h-9 w-9 p-0"
                        >
                          <ChevronDown className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              
              {/* Available preferences to add */}
              <div className="grid grid-cols-2 gap-3">
                {mediaTypes
                  .filter(type => !profile.preferred_media_types.find(p => p.type === type.id))
                  .map((type) => {
                    const Icon = type.icon;
                    return (
                      <div
                        key={type.id}
                        className="flex items-center space-x-2 p-3 border border-border hover:bg-muted/50 rounded-md cursor-pointer transition-colors"
                        onClick={() => togglePreference(type.id)}
                      >
                        <Checkbox
                          checked={false}
                        />
                        <Icon className="h-4 w-4" />
                        <span className="text-sm">{type.label}</span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <Label>Hidden Media Types</Label>
            <p className="text-sm text-muted-foreground">
              Choose which media types to hide across browse sections.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {mediaTypes.map((type) => {
                const Icon = type.icon;
                const checked = profile.hidden_media_types.includes(type.id);
                return (
                  <div
                    key={`hide-${type.id}`}
                    className="flex items-center space-x-2 p-3 border border-border hover:bg-muted/50 rounded-md cursor-pointer transition-colors"
                    onClick={() => toggleHidden(type.id)}
                  >
                    <Checkbox
                      checked={checked}
                    />
                    <Icon className="h-4 w-4" />
                    <span className="text-sm">{type.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
          <Label>Visualization Preferences</Label>
            <p className="text-sm text-muted-foreground">
              Choose how you want to see real-time progress graphs
            </p>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <BarChart2 className="h-4 w-4" />
                  Graph Type
                </Label>
                <GraphTypeSelector
                  value={profile.graph_type}
                  onChange={(type) => setProfile(prev => ({ ...prev, graph_type: type }))}
                  disabled={loading}
                />
                <p className="text-xs text-muted-foreground">
                  This affects how progress visualizations appear during live capture sessions
                </p>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <BarChart2 className="h-4 w-4" />
                  Rating System
                </Label>
                <RatingSystemSelector
                  value={profile.rating_ui}
                  onChange={(v) => setProfile(prev => ({ ...prev, rating_ui: v }))}
                  disabled={loading}
                />
                <p className="text-xs text-muted-foreground">
                  Choose your preferred control for rating episodes/chapters
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <Label>Appearance</Label>
            <p className="text-sm text-muted-foreground">
              Choose your preferred theme
            </p>
            <div className="flex items-center justify-between p-3 border rounded-md">
              <div className="flex items-center gap-2">
                <span className="text-sm">Theme</span>
              </div>
              <ThemeToggle />
            </div>
          </div>

          {profileState === "failed" && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-md border border-destructive/50 p-3 text-sm">
              <span>Your saved settings didn't load, so saving is off to keep them safe.</span>
              <Button variant="outline" size="sm" onClick={loadProfile}>Try again</Button>
            </div>
          )}

          <Button onClick={handleSave} disabled={loading || profileState !== "loaded"} className="w-full">
            {loading ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Account Actions</CardTitle>
          <CardDescription>
            Manage your account session
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            onClick={() => {
              replayTour();
              navigate("/dashboard");
            }}
            variant="outline"
            className="w-full"
          >
            Replay the tour
          </Button>
          <Button
            onClick={signOut}
            variant="destructive"
            className="w-full"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Profile;
