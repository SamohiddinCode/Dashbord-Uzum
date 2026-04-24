import { useState } from "react";
import { useListTeamMembers, useCreateTeamMember, useUpdateTeamMember, useDeleteTeamMember, getListTeamMembersQueryKey, getGetStatsSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Plus, MoreHorizontal, Users, Trash2, Edit2, Mail, Briefcase, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Team() {
  const { data: teamMembers, isLoading } = useListTeamMembers();
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  
  // Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const createMember = useCreateTeamMember();
  const updateMember = useUpdateTeamMember();
  const deleteMember = useDeleteTeamMember();

  const resetForm = () => {
    setName("");
    setEmail("");
    setRole("");
    setAvatarUrl("");
  };

  const openEdit = (member: any) => {
    setSelectedMember(member);
    setName(member.name);
    setEmail(member.email);
    setRole(member.role);
    setAvatarUrl(member.avatarUrl || "");
    setIsEditOpen(true);
  };

  const openDelete = (member: any) => {
    setSelectedMember(member);
    setIsDeleteOpen(true);
  };

  const handleCreate = () => {
    if (!name || !email || !role) return;
    
    createMember.mutate({
      data: {
        name,
        email,
        role,
        avatarUrl: avatarUrl || undefined
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTeamMembersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsSummaryQueryKey() });
        setIsCreateOpen(false);
        resetForm();
        toast({ title: "Team member added successfully" });
      },
      onError: () => {
        toast({ title: "Failed to add team member", variant: "destructive" });
      }
    });
  };

  const handleUpdate = () => {
    if (!selectedMember || !name || !email || !role) return;
    
    updateMember.mutate({
      id: selectedMember.id,
      data: {
        name,
        email,
        role,
        avatarUrl: avatarUrl || undefined
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTeamMembersQueryKey() });
        setIsEditOpen(false);
        toast({ title: "Team member updated successfully" });
      },
      onError: () => {
        toast({ title: "Failed to update team member", variant: "destructive" });
      }
    });
  };

  const handleDelete = () => {
    if (!selectedMember) return;
    
    deleteMember.mutate({ id: selectedMember.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTeamMembersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsSummaryQueryKey() });
        setIsDeleteOpen(false);
        toast({ title: "Team member removed successfully" });
      },
      onError: () => {
        toast({ title: "Failed to remove team member", variant: "destructive" });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team Directory</h1>
          <p className="text-muted-foreground mt-1">Manage workspace members and their roles.</p>
        </div>
        <Button onClick={() => { resetForm(); setIsCreateOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Add Member
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <div className="pt-4 space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-full" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : teamMembers && teamMembers.length > 0 ? (
          teamMembers.map((member) => (
            <Card key={member.id} className="group hover:shadow-md transition-shadow relative overflow-hidden">
              <CardContent className="p-6">
                <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(member)}>
                        <Edit2 className="mr-2 h-4 w-4" />
                        Edit Profile
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-red-600" onClick={() => openDelete(member)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Remove Member
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                
                <div className="flex items-start gap-4">
                  <Avatar className="h-14 w-14 border-2 border-background shadow-sm">
                    {member.avatarUrl ? <AvatarImage src={member.avatarUrl} alt={member.name} /> : null}
                    <AvatarFallback className="text-lg font-medium">{member.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <h3 className="font-semibold text-lg leading-none">{member.name}</h3>
                    <p className="text-sm font-medium text-primary">{member.role}</p>
                  </div>
                </div>
                
                <div className="mt-6 space-y-3">
                  <div className="flex items-center text-sm text-muted-foreground gap-3">
                    <Mail className="h-4 w-4 text-muted-foreground/70" />
                    <span className="truncate">{member.email}</span>
                  </div>
                  
                  <div className="flex items-center justify-between text-sm pt-2 border-t mt-4">
                    <div className="flex flex-col items-center flex-1">
                      <span className="text-xs text-muted-foreground mb-1">Tasks</span>
                      <span className="font-semibold text-lg">{member.tasksAssigned}</span>
                    </div>
                    <div className="h-8 w-px bg-border"></div>
                    <div className="flex flex-col items-center flex-1">
                      <span className="text-xs text-muted-foreground mb-1">Completed</span>
                      <span className="font-semibold text-lg text-green-600 dark:text-green-500">{member.tasksCompleted}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full py-12 text-center border-2 border-dashed rounded-xl">
            <Users className="mx-auto h-12 w-12 text-muted-foreground opacity-50" />
            <h3 className="mt-4 text-lg font-semibold">No team members yet</h3>
            <p className="mb-4 text-muted-foreground">Add people to your workspace to start assigning tasks.</p>
            <Button onClick={() => { resetForm(); setIsCreateOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Add Member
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
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{isCreateOpen ? "Add Team Member" : "Edit Team Member"}</DialogTitle>
            <DialogDescription>
              {isCreateOpen ? "Invite a new person to your workspace." : "Update member profile details."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Full Name <span className="text-red-500">*</span></Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" autoFocus />
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="email">Email Address <span className="text-red-500">*</span></Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@example.com" />
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="role">Role / Job Title <span className="text-red-500">*</span></Label>
              <Input id="role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Frontend Engineer" />
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="avatarUrl">Avatar URL (Optional)</Label>
              <Input id="avatarUrl" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://example.com/avatar.jpg" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsCreateOpen(false); setIsEditOpen(false); }}>Cancel</Button>
            <Button onClick={isCreateOpen ? handleCreate : handleUpdate} disabled={!name || !email || !role || createMember.isPending || updateMember.isPending}>
              {createMember.isPending || updateMember.isPending ? "Saving..." : "Save Member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-red-600">Remove Member</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove {selectedMember?.name} from the workspace? 
              Their tasks will become unassigned. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteMember.isPending}>
              {deleteMember.isPending ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
