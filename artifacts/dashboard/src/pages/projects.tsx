import { useState } from "react";
import { useListProjects, useCreateProject, useUpdateProject, useDeleteProject, getListProjectsQueryKey, getGetStatsSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Plus, MoreHorizontal, FolderGit2, Trash2, Edit2, CheckCircle2, Circle, AlertCircle, Clock, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";

type ProjectStatus = "active" | "on_hold" | "completed" | "cancelled";

const PROJECT_COLORS = [
  "#ef4444", "#f97316", "#f59e0b", "#84cc16", "#10b981", 
  "#14b8a6", "#06b6d4", "#0ea5e9", "#3b82f6", "#6366f1", 
  "#8b5cf6", "#a855f7", "#d946ef", "#ec4899", "#f43f5e"
];

export default function Projects() {
  const { data: projects, isLoading: projectsLoading } = useListProjects();
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  
  // Form State
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [color, setColor] = useState(PROJECT_COLORS[8]);

  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const resetForm = () => {
    setName("");
    setDescription("");
    setStatus("active");
    setColor(PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)]);
  };

  const openEdit = (project: any) => {
    setSelectedProject(project);
    setName(project.name);
    setDescription(project.description || "");
    setStatus(project.status as ProjectStatus);
    setColor(project.color);
    setIsEditOpen(true);
  };

  const openDelete = (project: any) => {
    setSelectedProject(project);
    setIsDeleteOpen(true);
  };

  const handleCreate = () => {
    if (!name) return;
    
    createProject.mutate({
      data: {
        name,
        description: description || undefined,
        status,
        color
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsSummaryQueryKey() });
        setIsCreateOpen(false);
        resetForm();
        toast({ title: "Project created successfully" });
      },
      onError: () => {
        toast({ title: "Failed to create project", variant: "destructive" });
      }
    });
  };

  const handleUpdate = () => {
    if (!selectedProject || !name) return;
    
    updateProject.mutate({
      id: selectedProject.id,
      data: {
        name,
        description: description || undefined,
        status,
        color
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsSummaryQueryKey() });
        setIsEditOpen(false);
        toast({ title: "Project updated successfully" });
      },
      onError: () => {
        toast({ title: "Failed to update project", variant: "destructive" });
      }
    });
  };

  const handleDelete = () => {
    if (!selectedProject) return;
    
    deleteProject.mutate({ id: selectedProject.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsSummaryQueryKey() });
        setIsDeleteOpen(false);
        toast({ title: "Project deleted successfully" });
      },
      onError: () => {
        toast({ title: "Failed to delete project", variant: "destructive" });
      }
    });
  };

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'active': return <Badge variant="default" className="bg-blue-500 hover:bg-blue-600">Active</Badge>;
      case 'on_hold': return <Badge variant="secondary" className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400">On Hold</Badge>;
      case 'completed': return <Badge variant="default" className="bg-green-500 hover:bg-green-600">Completed</Badge>;
      case 'cancelled': return <Badge variant="destructive">Cancelled</Badge>;
      default: return <Badge variant="outline">Unknown</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground mt-1">Organize tasks into high-level initiatives.</p>
        </div>
        <Button onClick={() => { resetForm(); setIsCreateOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> New Project
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projectsLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <div className="h-2 w-full bg-muted animate-pulse" />
              <CardHeader className="pb-2">
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-16 w-full" />
              </CardContent>
              <CardFooter className="pt-0">
                <Skeleton className="h-4 w-full" />
              </CardFooter>
            </Card>
          ))
        ) : projects && projects.length > 0 ? (
          projects.map((project) => {
            const progress = project.taskCount > 0 
              ? Math.round((project.completedTaskCount / project.taskCount) * 100) 
              : 0;

            return (
              <Card key={project.id} className="overflow-hidden group flex flex-col h-full hover:shadow-md transition-shadow">
                <div className="h-2 w-full" style={{ backgroundColor: project.color }} />
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div className="space-y-1 pr-4">
                    <CardTitle className="text-xl">{project.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(project.status)}
                      <span className="text-xs text-muted-foreground">
                        Updated {format(parseISO(project.updatedAt), "MMM d")}
                      </span>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity -mr-2">
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Project Actions</DropdownMenuLabel>
                      <DropdownMenuItem onClick={() => openEdit(project)}>
                        <Edit2 className="mr-2 h-4 w-4" />
                        Edit Details
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-red-600" onClick={() => openDelete(project)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete Project
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm text-muted-foreground line-clamp-2 min-h-[40px]">
                    {project.description || "No description provided."}
                  </p>
                </CardContent>
                <CardFooter className="flex-col items-start gap-4 bg-muted/30 pt-4 pb-4">
                  <div className="flex justify-between w-full text-sm font-medium">
                    <span>Progress</span>
                    <span>{progress}%</span>
                  </div>
                  <Progress value={progress} className="h-2 w-full" />
                  <div className="flex justify-between w-full text-xs text-muted-foreground pt-1">
                    <div className="flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                      <span>{project.completedTaskCount} completed</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <FolderGit2 className="h-3.5 w-3.5" />
                      <span>{project.taskCount} total tasks</span>
                    </div>
                  </div>
                </CardFooter>
              </Card>
            );
          })
        ) : (
          <div className="col-span-full py-12 text-center border-2 border-dashed rounded-xl">
            <FolderGit2 className="mx-auto h-12 w-12 text-muted-foreground opacity-50" />
            <h3 className="mt-4 text-lg font-semibold">No projects yet</h3>
            <p className="mb-4 text-muted-foreground">Create your first project to start organizing tasks.</p>
            <Button onClick={() => { resetForm(); setIsCreateOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Create Project
            </Button>
          </div>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={isCreateOpen || isEditOpen} onOpenChange={(open) => {
        if (!open) {
          setIsCreateOpen(false);
          setIsEditOpen(false);
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{isCreateOpen ? "Create New Project" : "Edit Project"}</DialogTitle>
            <DialogDescription>
              {isCreateOpen ? "Set up a new workspace for tasks." : "Update project details."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="E.g. Q3 Marketing Launch" autoFocus />
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea 
                id="description" 
                value={description} 
                onChange={(e) => setDescription(e.target.value)} 
                placeholder="What is this project about?"
                className="resize-none h-24"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="status">Status</Label>
                <Select value={status} onValueChange={(val: ProjectStatus) => setStatus(val)}>
                  <SelectTrigger id="status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Theme Color</Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {PROJECT_COLORS.slice(0, 10).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`w-6 h-6 rounded-full border-2 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                        color === c ? 'border-primary ring-2 ring-primary ring-offset-2' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                      onClick={() => setColor(c)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsCreateOpen(false); setIsEditOpen(false); }}>Cancel</Button>
            <Button onClick={isCreateOpen ? handleCreate : handleUpdate} disabled={!name || createProject.isPending || updateProject.isPending}>
              {createProject.isPending || updateProject.isPending ? "Saving..." : "Save Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-red-600">Delete Project</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedProject?.name}"? 
              <span className="block mt-2 font-semibold">Warning: This will also delete all tasks associated with this project.</span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteProject.isPending}>
              {deleteProject.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
