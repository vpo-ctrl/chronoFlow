import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Shield, UserCog } from "lucide-react";

export default function UserManagement({ users, currentUser, onUpdateUser }) {
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  const filteredUsers = users.filter(user =>
    (user.email || "").toLowerCase().includes(search.toLowerCase()) ||
    (user.full_name || "").toLowerCase().includes(search.toLowerCase())
  );

  const toggleRole = async (user) => {
    if (user.id === currentUser.id) {
        // Prevent self-lockout in UI
        return; 
    }
    
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    setUpdatingId(user.id);
    try {
        await onUpdateUser(user.id, { role: newRole });
    } catch (error) {
        console.error("Error updating role:", error);
    }
    setUpdatingId(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 border-indigo-200 text-indigo-700 hover:bg-indigo-50">
          <UserCog className="w-4 h-4" />
          Manage Admins
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Shield className="w-5 h-5 text-indigo-600" />
            Manage Admin Access
          </DialogTitle>
          <DialogDescription>
            Grant or revoke admin privileges. Admins have full access to the dashboard and user management.
          </DialogDescription>
        </DialogHeader>

        <div className="relative my-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search users by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <ScrollArea className="flex-1 -mr-4 pr-4 h-[400px]">
          <div className="space-y-2">
            {filteredUsers.length === 0 ? (
                <div className="text-center text-slate-500 py-8 bg-slate-50 rounded-lg">
                    <p>No users found matching "{search}"</p>
                </div>
            ) : (
                filteredUsers.map((user) => (
                <div
                    key={user.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                >
                    <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">
                                {user.full_name || user.display_name || "Unnamed User"}
                            </span>
                            {user.id === currentUser.id && (
                                <Badge variant="secondary" className="text-[10px] bg-slate-200">You</Badge>
                            )}
                        </div>
                        <span className="text-sm text-slate-500">{user.email}</span>
                    </div>
                    
                    <div className="flex items-center gap-3">
                        {user.role === 'admin' ? (
                            <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 border-0">
                                Admin
                            </Badge>
                        ) : (
                            <Badge variant="outline" className="text-slate-500 bg-white">
                                User
                            </Badge>
                        )}

                        <Button
                            size="sm"
                            variant={user.role === 'admin' ? "destructive" : "default"}
                            disabled={updatingId === user.id || user.id === currentUser.id}
                            onClick={() => toggleRole(user)}
                            className={
                                user.role === 'admin' 
                                ? "w-28 opacity-90 hover:opacity-100" 
                                : "w-28 bg-indigo-600 hover:bg-indigo-700"
                            }
                        >
                            {updatingId === user.id ? (
                                "Updating..."
                            ) : user.role === 'admin' ? (
                                "Revoke"
                            ) : (
                                "Make Admin"
                            )}
                        </Button>
                    </div>
                </div>
                ))
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}