import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, User, GraduationCap, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";

type AuthMode = "signin" | "signup" | "magiclink";
type UserType = "student" | "faculty" | "staff";

const Auth = () => {
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [signupData, setSignupData] = useState({
    fullName: "",
    usn: "",
    userType: "student" as UserType
  });
  const [signinUserType, setSigninUserType] = useState<UserType>("student");
  const [staffData, setStaffData] = useState({
    canteenId: ""
  });
  const [canteens, setCanteens] = useState<Array<{ id: string; name: string }>>([]);
  const [pendingEmailAction, setPendingEmailAction] = useState<"confirm" | "magiclink" | null>(null);
  
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    // Fetch canteens for staff login/signup
    const fetchCanteens = async () => {
      const { data } = await supabase
        .from('canteens')
        .select('id, name')
        .eq('is_active', true);
      if (data) setCanteens(data);
    };
    fetchCanteens();

    // Check if user is already logged in and route by role
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        // Check staff_profiles table first
        const { data: staffProfile } = await supabase
          .from('staff_profiles')
          .select('id')
          .eq('user_id', session.user.id)
          .maybeSingle();
        if (staffProfile) {
          navigate('/staff/dashboard');
        } else {
          navigate('/');
        }
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        setTimeout(async () => {
          // Complete staff signup if pending
          const signupCanteenId = localStorage.getItem('staffSignupCanteenId');
          if (signupCanteenId) {
            try {
              // Create staff profile directly in staff_profiles table
              const { error: staffError } = await supabase
                .from('staff_profiles')
                .insert({
                  user_id: session.user.id,
                  email: session.user.email || '',
                  canteen_id: signupCanteenId
                });
              
              if (staffError) {
                toast({ title: 'Signup notice', description: staffError.message || 'Could not register as staff for this canteen.' });
              } else {
                toast({ title: 'Staff account created', description: 'You are registered as canteen staff.' });
              }
            } catch (error) {
              toast({ title: 'Signup notice', description: 'Could not register as staff for this canteen.' });
            }
            localStorage.removeItem('staffSignupCanteenId');
          }

          // Route by checking staff_profiles table first
          const { data: staffProfile } = await supabase
            .from('staff_profiles')
            .select('id')
            .eq('user_id', session.user.id)
            .maybeSingle();

          if (staffProfile) {
            navigate('/staff/dashboard');
          } else {
            navigate('/');
          }
        }, 0);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (signinUserType === 'staff') {
        if (!staffData.canteenId) {
          toast({ title: 'Canteen required', description: 'Please select your canteen', variant: 'destructive' });
          return;
        }
        if (!email.trim()) {
          toast({ title: 'Email required', description: 'Enter your email to receive a magic link', variant: 'destructive' });
          return;
        }
        // Check staff limit first
        const { data: canCreateStaff, error: limitErr } = await supabase.rpc('check_staff_limit');
        if (limitErr) {
          toast({ title: 'Sign-in error', description: 'Please try again later.', variant: 'destructive' });
          return;
        }
        if (!canCreateStaff) {
          toast({ title: 'Staff access restricted', description: 'Maximum staff limit reached. Cannot access staff accounts at this time.', variant: 'destructive' });
          return;
        }

        // Pre-check staff exists in staff_profiles table for selected canteen
        const { data: exists, error: existsErr } = await supabase.rpc('staff_exists_in_staff_profiles', {
          p_canteen_id: staffData.canteenId,
          p_email: email.trim().toLowerCase(),
        });
        if (existsErr) {
          toast({ title: 'Sign-in error', description: 'Please try again later.', variant: 'destructive' });
          return;
        }
        if (!exists) {
          toast({ title: 'Not registered', description: 'No staff account found for this canteen. Please create account first.', variant: 'destructive' });
          return;
        }

        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim().toLowerCase(),
          options: { emailRedirectTo: `${window.location.origin}/auth`, shouldCreateUser: false }
        });
        if (error) {
          const msg = error.message?.toLowerCase() || '';
          const friendly =
            msg.includes('user not found') || msg.includes('no user found')
              ? 'No staff account found for this email. If you are staff, please sign up first.'
              : error.message;
          toast({ title: 'Sign-in failed', description: friendly, variant: 'destructive' });
        } else {
          setPendingEmailAction('magiclink');
          setAuthMode('magiclink');
          toast({ title: 'Magic link sent', description: 'Check your email to complete sign-in.' });
        }
        return;
      }

      // Student/Faculty login (college email only)
      if (!email.includes('bmsit') || !email.endsWith('.in')) {
        toast({
          title: 'Invalid Email',
          description: "Please use a valid BMSIT college email ID (must contain 'bmsit' and end with '.in')",
          variant: 'destructive'
        });
        return;
      }

      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: `${window.location.origin}/auth`, shouldCreateUser: false }
      });
      if (error) {
        const msg = error.message?.toLowerCase() || '';
        const friendly =
          msg.includes('user not found') || msg.includes('no user found') ||
          msg.includes('otp_disabled') || msg.includes('signups not allowed for otp')
            ? 'No account found for this email. Please sign up first.'
            : error.message;
        toast({ title: 'Sign-in failed', description: friendly, variant: 'destructive' });
      } else {
        setPendingEmailAction('magiclink');
        setAuthMode('magiclink');
        toast({ title: 'Magic Link Sent!', description: 'Check your college email and click the magic link to sign in' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (signupData.userType !== 'staff') {
      if (!email.includes('bmsit') || !email.endsWith('.in')) {
        toast({
          title: "Invalid Email",
          description: "Please use a valid BMSIT college email ID (must contain 'bmsit' and end with '.in')",
          variant: "destructive"
        });
        return;
      }
      if (!signupData.fullName.trim()) {
        toast({ title: "Name Required", description: "Please enter your full name", variant: "destructive" });
        return;
      }
      if (signupData.userType === 'student' && !signupData.usn.trim()) {
        toast({ title: "USN Required", description: "Please enter your USN", variant: "destructive" });
        return;
      }
    } else {
      // STAFF: same signup flow as students/faculty
      if (!staffData.canteenId) {
        toast({ title: 'Canteen Required', description: 'Select a canteen for your staff account', variant: 'destructive' });
        return;
      }
      if (!email.trim()) {
        toast({ title: 'Email Required', description: 'Please enter an email', variant: 'destructive' });
        return;
      }
    }

    setLoading(true);
    
    if (signupData.userType === 'staff') {
      // Check staff limit first for staff signup
      const { data: canCreateStaff, error: limitErr } = await supabase.rpc('check_staff_limit');
      if (limitErr) {
        toast({ title: 'Signup error', description: 'Please try again later.', variant: 'destructive' });
        setLoading(false);
        return;
      }
      if (!canCreateStaff) {
        toast({ title: 'Cannot create account', description: 'Maximum staff limit (4) reached. Cannot create more staff accounts.', variant: 'destructive' });
        setLoading(false);
        return;
      }
      
      // Store canteen selection for post-confirmation processing
      localStorage.setItem('staffSignupCanteenId', staffData.canteenId);
    }
    
    const { error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password: Math.random().toString(36).slice(-12),
      options: {
        emailRedirectTo: `${window.location.origin}/auth`,
        data: {
          full_name: signupData.userType === 'staff' ? '' : signupData.fullName,
          user_type: signupData.userType,
          usn: signupData.userType === 'student' ? signupData.usn : ''
        }
      }
    });

    if (error) {
      const msg = error.message?.toLowerCase() || '';
      const friendly =
        msg.includes('already registered') || msg.includes('user already')
          ? 'An account already exists for this email. Please sign in.'
          : error.message;
      toast({ title: 'Signup failed', description: friendly, variant: 'destructive' });
    } else {
      setPendingEmailAction('confirm');
      setAuthMode('magiclink');
      toast({ title: 'Confirm your signup', description: 'Check your email and click the confirmation link to activate your account' });
    }
    setLoading(false);
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto">
            <GraduationCap className="w-6 h-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Book Your Table</h1>
          <p className="text-muted-foreground">
            {authMode === "magiclink" ? "Check your email for the link" : 
             authMode === "signup" ? "Create your account (Students, Faculty or Staff)" : "Sign in to your account"}
          </p>
        </div>

        {authMode === "signin" && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Login as
              </Label>
              <Select value={signinUserType} onValueChange={(value: UserType) => setSigninUserType(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="faculty">Faculty</SelectItem>
                  <SelectItem value="staff">Canteen Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {signinUserType === "staff" && (
              <>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <GraduationCap className="w-4 h-4" />
                    Select Canteen
                  </Label>
                  <Select value={staffData.canteenId} onValueChange={(value) => 
                    setStaffData(prev => ({ ...prev, canteenId: value }))
                  }>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose your canteen" />
                    </SelectTrigger>
                    <SelectContent>
                      {canteens.map(canteen => (
                        <SelectItem key={canteen.id} value={canteen.id}>
                          {canteen.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Email ID
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={signinUserType === 'staff' ? 'your.email@example.com' : 'your.name@bmsit.in'}
                required
              />
            </div>
            
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing In..." : "Sign In"}
            </Button>
            
            <div className="text-center">
              <Button
                type="button"
                variant="link"
                onClick={() => setAuthMode("signup")}
                className="text-sm"
              >
                Don't have an account? Sign up
              </Button>
            </div>
          </form>
        )}

          {authMode === "signup" && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  User Type
                </Label>
                <Select value={signupData.userType} onValueChange={(value: UserType) => 
                  setSignupData(prev => ({ ...prev, userType: value }))
                }>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="faculty">Faculty</SelectItem>
                    <SelectItem value="staff">Canteen Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Staff flow: User Type → Select Canteen → Email ID */}
              {signupData.userType === 'staff' && (
                <>
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4" />
                      Select Canteen
                    </Label>
                    <Select value={staffData.canteenId} onValueChange={(value) => 
                      setStaffData(prev => ({ ...prev, canteenId: value }))
                    }>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose your canteen" />
                      </SelectTrigger>
                      <SelectContent>
                        {canteens.map(canteen => (
                          <SelectItem key={canteen.id} value={canteen.id}>
                            {canteen.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      Email ID *
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your.email@example.com"
                      required
                    />
                  </div>
                </>
              )}

              {/* Student flow: User Type → Full Name → USN → Email ID */}
              {signupData.userType === 'student' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="fullName" className="flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Full Name *
                    </Label>
                    <Input
                      id="fullName"
                      value={signupData.fullName}
                      onChange={(e) => setSignupData(prev => ({ ...prev, fullName: e.target.value }))}
                      placeholder="Enter your full name"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="usn" className="flex items-center gap-2">
                      <Shield className="w-4 h-4" />
                      USN *
                    </Label>
                    <Input
                      id="usn"
                      value={signupData.usn}
                      onChange={(e) => setSignupData(prev => ({ ...prev, usn: e.target.value.toUpperCase() }))}
                      placeholder="Enter your USN"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      Email ID *
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your.name@bmsit.in"
                      required
                    />
                  </div>
                </>
              )}

              {/* Faculty flow: User Type → Full Name → Email ID */}
              {signupData.userType === 'faculty' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="fullName" className="flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Full Name *
                    </Label>
                    <Input
                      id="fullName"
                      value={signupData.fullName}
                      onChange={(e) => setSignupData(prev => ({ ...prev, fullName: e.target.value }))}
                      placeholder="Enter your full name"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      Email ID *
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your.name@bmsit.in"
                      required
                    />
                  </div>
                </>
              )}
            
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating account..." : "Create account"}
            </Button>
            
            <div className="text-center">
              <Button
                type="button"
                variant="link"
                onClick={() => setAuthMode("signin")}
                className="text-sm"
              >
                Already have an account? Sign in
              </Button>
            </div>
          </form>
        )}

        {authMode === "magiclink" && (
          <Card className="p-6 space-y-4">
            <div className="text-center space-y-2">
              <Mail className="w-12 h-12 mx-auto text-primary" />
              <h2 className="text-xl font-semibold">Check Your Email</h2>
              <p className="text-sm text-muted-foreground">
                {pendingEmailAction === 'confirm'
                  ? "We've sent a confirmation link to your email. Click it to activate your account."
                  : "We've sent a magic sign-in link to your email. Click it to complete sign-in."}
              </p>
            </div>

            <Button 
              variant="outline" 
              className="w-full" 
              onClick={() => setAuthMode("signin")}
            >
              Back to Sign In
            </Button>
          </Card>
        )}
      </Card>
    </div>
  );
};

export default Auth;