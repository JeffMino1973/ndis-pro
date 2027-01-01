import { ShieldCheck } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import RegistrationPanel from "@/components/provider/RegistrationPanel";
import InsurancePanel from "@/components/provider/InsurancePanel";

export default function ProviderRegister() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center">
          <ShieldCheck size={20} className="text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Provider Register</h2>
          <p className="text-muted-foreground text-sm">Legal identity, registration scope and insurance — admin only</p>
        </div>
      </div>

      <Tabs defaultValue="registration">
        <TabsList className="rounded-xl">
          <TabsTrigger value="registration" className="rounded-lg">Legal & Registration</TabsTrigger>
          <TabsTrigger value="insurance" className="rounded-lg">Insurance</TabsTrigger>
        </TabsList>
        <TabsContent value="registration" className="mt-4">
          <RegistrationPanel />
        </TabsContent>
        <TabsContent value="insurance" className="mt-4">
          <InsurancePanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}